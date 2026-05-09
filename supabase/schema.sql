-- ============================================================
-- Convert — Supabase schema
-- ============================================================
--
-- TODO: ADDING A NEW PRESET
--   Presets are stored as plain text keys in conversion_jobs.preset.
--   No schema change is required when adding a new preset.
--   Just add it to lib/presets.ts and follow the checklist there.
--
-- TODO: ADDING A NEW FREE TOOL (e.g. a compressor, cropper)
--   If the tool needs usage tracking beyond Redis rate limits:
--     1. Either add a new usage table (e.g. tool_usage_monthly) following
--        the pattern of usage_monthly + usage_ledger below.
--     2. Or add a column to usage_monthly (e.g. resizes_used) and update
--        the reserve_usage / refund_usage functions accordingly.
--     3. Add the new quota field to PlanFeatures in lib/plans.ts.
--     4. Add RLS policies for any new tables below.
--
-- TODO: ADDING A NEW PLAN TIER
--   1. Add the tier to lib/plans.ts PLANS and PLAN_LIMITS.
--   2. Add planFromStripePrice() mapping in lib/plans.ts.
--   3. Add the Stripe price ID to .env.local and Vercel env vars.
--   4. No schema change needed — plan is stored as text in profiles.plan.
--   5. If the new plan has a different monthly_image_limit default, update
--      the handle_new_user() trigger below if it auto-assigns on signup.
--
-- ============================================================

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  plan text not null default 'free',
  monthly_image_limit integer not null default 20,
  stripe_customer_id text,
  stripe_subscription_id text,
  subscription_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.usage_monthly (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month text not null,
  images_used integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, month)
);

alter table public.usage_monthly
  add column if not exists updated_at timestamptz not null default now();

create table if not exists public.conversion_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  preset text not null,
  status text not null default 'queued',
  source_image_count integer not null default 0,
  output_file_count integer not null default 0,
  retry_count integer not null default 0,
  business_name text,
  watermark_text text,
  filename_prefix text,
  zip_path text,
  error_message text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.conversion_jobs
  add column if not exists retry_count integer not null default 0,
  add column if not exists error_message text,
  add column if not exists started_at timestamptz,
  add column if not exists completed_at timestamptz;

-- Feature-expansion (2026-05): per-listing folder, photo enhancement,
-- virtual staging, room labels, and email-the-zip all hang off conversion_jobs.
alter table public.conversion_jobs
  add column if not exists listing_label text,
  add column if not exists options jsonb not null default '{}'::jsonb,
  add column if not exists notify_emails text[] not null default '{}'::text[],
  add column if not exists notify_errors text[],
  add column if not exists notify_sent_at timestamptz,
  add column if not exists watermark_logo_path text,
  add column if not exists watermark_logo_position text,
  add column if not exists watermark_logo_opacity numeric,
  add column if not exists watermark_logo_scale text;

do $$
begin
  alter table public.conversion_jobs
    add constraint conversion_jobs_status_check
    check (status in ('queued', 'processing', 'completed', 'failed', 'cancelled'));
exception
  when duplicate_object then null;
end $$;

create table if not exists public.conversion_job_files (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.conversion_jobs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  original_filename text not null,
  source_path text not null,
  mime_type text,
  bytes bigint,
  status text not null default 'uploaded',
  -- 'main'   = standard image (non-paired presets, or legacy rows)
  -- 'after'  = the processed image in a before/after pair (generates all standard outputs)
  -- 'before' = the reference image in a before/after pair (used only for collage, no standard outputs)
  file_role text not null default 'main',
  created_at timestamptz not null default now()
);
-- Migration: add file_role to existing deployments
alter table public.conversion_job_files add column if not exists file_role text not null default 'main';

-- Feature-expansion (2026-05): cover photo + room labels + virtual staging
-- per-file flags. Each is nullable / boolean-default so legacy rows are unchanged.
alter table public.conversion_job_files
  add column if not exists is_cover boolean not null default false,
  add column if not exists is_staged boolean not null default false,
  add column if not exists staged_room_type text,
  add column if not exists room_label text,
  add column if not exists room_label_source text not null default 'manual';

-- At most one cover photo per job. Partial index = SQL constraint enforced
-- only when is_cover = true, so the default `false` rows don't conflict.
create unique index if not exists conversion_job_files_one_cover_per_job
  on public.conversion_job_files(job_id)
  where is_cover = true;

create table if not exists public.usage_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid references public.conversion_jobs(id) on delete set null,
  month text not null,
  amount integer not null,
  type text not null check (type in ('reservation', 'refund', 'adjustment')),
  reason text,
  created_at timestamptz not null default now()
);

create unique index if not exists usage_ledger_one_reservation_per_job
  on public.usage_ledger(job_id)
  where type = 'reservation' and job_id is not null;

create unique index if not exists usage_ledger_one_refund_per_job
  on public.usage_ledger(job_id)
  where type = 'refund' and job_id is not null;

create index if not exists usage_ledger_user_month_idx
  on public.usage_ledger(user_id, month, created_at desc);

create table if not exists public.preset_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  business_type text not null,
  platforms text not null,
  weekly_image_volume text,
  requested_outputs text not null,
  email text not null,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

do $$
begin
  alter table public.preset_requests
    add constraint preset_requests_status_check
    check (status in ('new', 'reviewing', 'planned', 'completed', 'rejected'));
exception
  when duplicate_object then null;
end $$;

create table if not exists public.brand_kits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  business_name text,
  logo_path text,
  watermark_text text,
  filename_prefix text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Feature-expansion (2026-05): brand-kit logo placement controls.
alter table public.brand_kits
  add column if not exists logo_position text not null default 'bottom-right',
  add column if not exists logo_opacity numeric not null default 0.85,
  add column if not exists logo_scale text not null default 'medium';

do $$
begin
  alter table public.brand_kits
    add constraint brand_kits_logo_position_check
    check (logo_position in ('top-left', 'top-right', 'bottom-left', 'bottom-right'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.brand_kits
    add constraint brand_kits_logo_scale_check
    check (logo_scale in ('small', 'medium', 'large'));
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.brand_kits
    add constraint brand_kits_logo_opacity_range
    check (logo_opacity >= 0.30 and logo_opacity <= 1.00);
exception
  when duplicate_object then null;
end $$;

create unique index if not exists brand_kits_one_per_user
  on public.brand_kits(user_id);

create table if not exists public.stripe_events (
  event_id text primary key,
  type text not null,
  processed_at timestamptz not null default now()
);

create or replace function public.reserve_usage(
  p_user_id uuid,
  p_month text,
  p_job_id uuid,
  p_amount integer,
  p_limit integer default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current integer;
  v_new_total integer;
begin
  if p_amount <= 0 then
    raise exception 'Usage reservation amount must be positive';
  end if;

  insert into public.usage_monthly(user_id, month, images_used)
  values(p_user_id, p_month, 0)
  on conflict(user_id, month) do nothing;

  select images_used
  into v_current
  from public.usage_monthly
  where user_id = p_user_id and month = p_month
  for update;

  if exists (
    select 1 from public.usage_ledger
    where job_id = p_job_id and type = 'reservation'
  ) then
    return coalesce(v_current, 0);
  end if;

  if p_limit is not null and coalesce(v_current, 0) + p_amount > p_limit then
    raise exception 'Monthly image limit exceeded';
  end if;

  insert into public.usage_ledger(user_id, job_id, month, amount, type, reason)
  values(p_user_id, p_job_id, p_month, p_amount, 'reservation', 'job_queued');

  update public.usage_monthly
  set images_used = images_used + p_amount,
      updated_at = now()
  where user_id = p_user_id and month = p_month
  returning images_used into v_new_total;

  return v_new_total;
end;
$$;

create or replace function public.refund_usage(
  p_user_id uuid,
  p_month text,
  p_job_id uuid,
  p_amount integer,
  p_reason text default 'job_failed'
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_total integer;
begin
  if p_amount <= 0 then
    raise exception 'Usage refund amount must be positive';
  end if;

  insert into public.usage_monthly(user_id, month, images_used)
  values(p_user_id, p_month, 0)
  on conflict(user_id, month) do nothing;

  if not exists (
    select 1 from public.usage_ledger
    where job_id = p_job_id and type = 'reservation'
  ) then
    select images_used into v_new_total
    from public.usage_monthly
    where user_id = p_user_id and month = p_month;
    return coalesce(v_new_total, 0);
  end if;

  if exists (
    select 1 from public.usage_ledger
    where job_id = p_job_id and type = 'refund'
  ) then
    select images_used into v_new_total
    from public.usage_monthly
    where user_id = p_user_id and month = p_month;
    return coalesce(v_new_total, 0);
  end if;

  insert into public.usage_ledger(user_id, job_id, month, amount, type, reason)
  values(p_user_id, p_job_id, p_month, -abs(p_amount), 'refund', coalesce(p_reason, 'job_failed'));

  update public.usage_monthly
  set images_used = greatest(0, images_used - abs(p_amount)),
      updated_at = now()
  where user_id = p_user_id and month = p_month
  returning images_used into v_new_total;

  return coalesce(v_new_total, 0);
end;
$$;

create or replace function public.adjust_usage(
  p_user_id uuid,
  p_month text,
  p_amount integer,
  p_reason text
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_total integer;
begin
  insert into public.usage_monthly(user_id, month, images_used)
  values(p_user_id, p_month, 0)
  on conflict(user_id, month) do nothing;

  insert into public.usage_ledger(user_id, month, amount, type, reason)
  values(p_user_id, p_month, p_amount, 'adjustment', p_reason);

  update public.usage_monthly
  set images_used = greatest(0, images_used + p_amount),
      updated_at = now()
  where user_id = p_user_id and month = p_month
  returning images_used into v_new_total;

  return coalesce(v_new_total, 0);
end;
$$;

create or replace function public.increment_monthly_usage(p_user_id uuid, p_month text, p_amount integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.usage_monthly(user_id, month, images_used)
  values(p_user_id, p_month, greatest(0, p_amount))
  on conflict(user_id, month)
  do update set images_used = greatest(0, public.usage_monthly.images_used + p_amount),
                updated_at = now();
end;
$$;

-- TODO: if the free plan's default monthly_image_limit changes, update the
-- values() call below to match PLAN_LIMITS.free in lib/plans.ts.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.profiles(id, email, plan, monthly_image_limit)
  values(new.id, new.email, 'free', 20)
  on conflict(id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.usage_monthly enable row level security;
alter table public.usage_ledger enable row level security;
alter table public.conversion_jobs enable row level security;
alter table public.conversion_job_files enable row level security;
alter table public.preset_requests enable row level security;
alter table public.brand_kits enable row level security;
alter table public.stripe_events enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "usage_select_own" on public.usage_monthly;
drop policy if exists "usage_ledger_select_own" on public.usage_ledger;
drop policy if exists "jobs_select_own" on public.conversion_jobs;
drop policy if exists "files_select_own" on public.conversion_job_files;
drop policy if exists "preset_requests_insert_any" on public.preset_requests;
drop policy if exists "preset_requests_select_own" on public.preset_requests;
drop policy if exists "brand_kits_select_own" on public.brand_kits;
drop policy if exists "brand_kits_insert_own" on public.brand_kits;
drop policy if exists "brand_kits_update_own" on public.brand_kits;

create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "usage_select_own" on public.usage_monthly for select using (auth.uid() = user_id);
create policy "usage_ledger_select_own" on public.usage_ledger for select using (auth.uid() = user_id);
create policy "jobs_select_own" on public.conversion_jobs for select using (auth.uid() = user_id);
create policy "files_select_own" on public.conversion_job_files for select using (auth.uid() = user_id);
create policy "preset_requests_insert_any" on public.preset_requests for insert with check (true);
create policy "preset_requests_select_own" on public.preset_requests for select using (auth.uid() = user_id);
create policy "brand_kits_select_own" on public.brand_kits for select using (auth.uid() = user_id);
create policy "brand_kits_insert_own" on public.brand_kits for insert with check (auth.uid() = user_id);
create policy "brand_kits_update_own" on public.brand_kits for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- TODO: if HEIC/HEIF support is fully verified in production, add
-- 'image/heic' and 'image/heif' to the allowed_mime_types arrays below.
-- The API route (app/api/jobs/create/route.ts) already accepts HEIC —
-- this bucket policy is a secondary guard.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('source-images', 'source-images', false, 26214400, array['image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do nothing;

-- Keep the bucket cap in sync with MAX_FILE_BYTES in app/api/jobs/create/route.ts
-- (currently 25 MB). `on conflict do nothing` above only takes effect for
-- fresh installs, so we explicitly update the running bucket here too.
update storage.buckets
set file_size_limit = 26214400
where id = 'source-images' and (file_size_limit is null or file_size_limit < 26214400);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('output-zips', 'output-zips', false, 524288000, array['application/zip'])
on conflict (id) do nothing;

-- Feature-expansion (2026-05): private bucket holding each user's uploaded
-- brand-kit logo. Limit 2 MB; PNG/WebP/SVG only. Worker uses the service-role
-- client to read these; users never get a public URL.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('brand-assets', 'brand-assets', false, 2097152, array['image/png','image/webp','image/svg+xml'])
on conflict (id) do nothing;
