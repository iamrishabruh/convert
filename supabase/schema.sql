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
  unique(user_id, month)
);

create table if not exists public.conversion_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  preset text not null,
  status text not null default 'queued',
  source_image_count integer not null default 0,
  output_file_count integer not null default 0,
  business_name text,
  watermark_text text,
  filename_prefix text,
  zip_path text,
  error_message text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.conversion_job_files (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.conversion_jobs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  original_filename text not null,
  source_path text not null,
  mime_type text,
  bytes bigint,
  status text not null default 'uploaded',
  created_at timestamptz not null default now()
);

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

create or replace function public.increment_monthly_usage(p_user_id uuid, p_month text, p_amount integer)
returns void
language plpgsql
security definer
as $$
begin
  insert into public.usage_monthly(user_id, month, images_used)
  values(p_user_id, p_month, p_amount)
  on conflict(user_id, month)
  do update set images_used = public.usage_monthly.images_used + p_amount;
end;
$$;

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
alter table public.conversion_jobs enable row level security;
alter table public.conversion_job_files enable row level security;
alter table public.preset_requests enable row level security;
alter table public.brand_kits enable row level security;

create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "usage_select_own" on public.usage_monthly for select using (auth.uid() = user_id);
create policy "jobs_select_own" on public.conversion_jobs for select using (auth.uid() = user_id);
create policy "files_select_own" on public.conversion_job_files for select using (auth.uid() = user_id);
create policy "preset_requests_insert_any" on public.preset_requests for insert with check (true);
create policy "preset_requests_select_own" on public.preset_requests for select using (auth.uid() = user_id);
create policy "brand_kits_select_own" on public.brand_kits for select using (auth.uid() = user_id);
create policy "brand_kits_insert_own" on public.brand_kits for insert with check (auth.uid() = user_id);
create policy "brand_kits_update_own" on public.brand_kits for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('source-images', 'source-images', false, 15728640, array['image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('output-zips', 'output-zips', false, 524288000, array['application/zip'])
on conflict (id) do nothing;
