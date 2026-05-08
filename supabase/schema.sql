-- Convert MVP Supabase schema
-- Run this in Supabase SQL Editor after creating your project.

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  plan text not null default 'free',
  monthly_image_limit int not null default 20,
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
  images_used int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, month)
);

create table if not exists public.conversion_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  preset text not null,
  status text not null default 'queued',
  source_image_count int not null default 0,
  output_file_count int not null default 0,
  source_total_bytes bigint,
  output_total_bytes bigint,
  zip_path text,
  error_message text,
  month_key text not null,
  business_name text,
  watermark_text text,
  filename_prefix text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversion_job_files (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.conversion_jobs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  original_filename text not null,
  source_path text not null,
  status text not null default 'uploaded',
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.preset_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  email text,
  business_type text,
  platforms text,
  weekly_image_volume text,
  requested_outputs text,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

create table if not exists public.brand_kits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  business_name text,
  logo_url text,
  watermark_text text,
  filename_prefix text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.reserve_image_usage(p_user_id uuid, p_month text, p_count int)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_limit int;
  v_used int;
  v_remaining int;
begin
  select monthly_image_limit into v_limit from public.profiles where id = p_user_id;
  if v_limit is null then
    insert into public.profiles (id, monthly_image_limit, plan) values (p_user_id, 20, 'free') on conflict (id) do nothing;
    v_limit := 20;
  end if;

  insert into public.usage_monthly (user_id, month, images_used)
  values (p_user_id, p_month, 0)
  on conflict (user_id, month) do nothing;

  select images_used into v_used
  from public.usage_monthly
  where user_id = p_user_id and month = p_month
  for update;

  v_remaining := greatest(v_limit - v_used, 0);
  if p_count > v_remaining then
    return jsonb_build_object('ok', false, 'limit', v_limit, 'used', v_used, 'remaining', v_remaining);
  end if;

  update public.usage_monthly
  set images_used = images_used + p_count, updated_at = now()
  where user_id = p_user_id and month = p_month;

  return jsonb_build_object('ok', true, 'limit', v_limit, 'used', v_used + p_count, 'remaining', v_limit - (v_used + p_count));
end;
$$;

create or replace function public.refund_image_usage(p_user_id uuid, p_month text, p_count int)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.usage_monthly
  set images_used = greatest(images_used - p_count, 0), updated_at = now()
  where user_id = p_user_id and month = p_month;
end;
$$;

alter table public.profiles enable row level security;
alter table public.usage_monthly enable row level security;
alter table public.conversion_jobs enable row level security;
alter table public.conversion_job_files enable row level security;
alter table public.preset_requests enable row level security;
alter table public.brand_kits enable row level security;

drop policy if exists "profiles self read" on public.profiles;
create policy "profiles self read" on public.profiles for select using (auth.uid() = id);

drop policy if exists "profiles self update" on public.profiles;
create policy "profiles self update" on public.profiles for update using (auth.uid() = id);

drop policy if exists "usage self read" on public.usage_monthly;
create policy "usage self read" on public.usage_monthly for select using (auth.uid() = user_id);

drop policy if exists "jobs self read" on public.conversion_jobs;
create policy "jobs self read" on public.conversion_jobs for select using (auth.uid() = user_id);

drop policy if exists "files self read" on public.conversion_job_files;
create policy "files self read" on public.conversion_job_files for select using (auth.uid() = user_id);

drop policy if exists "preset requests insert" on public.preset_requests;
create policy "preset requests insert" on public.preset_requests for insert with check (true);

drop policy if exists "preset requests self read" on public.preset_requests;
create policy "preset requests self read" on public.preset_requests for select using (auth.uid() = user_id);

drop policy if exists "brand kits self" on public.brand_kits;
create policy "brand kits self" on public.brand_kits for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Create private buckets in Storage UI or run these if storage schema is available:
insert into storage.buckets (id, name, public)
values ('source-images', 'source-images', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('output-zips', 'output-zips', false)
on conflict (id) do nothing;
