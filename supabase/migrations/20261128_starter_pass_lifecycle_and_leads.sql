-- ==============================================================================
-- Migration: 20261128_starter_pass_lifecycle_and_leads.sql
-- Adds lifecycle & preference columns to public.candidate_passes
-- and creates public.candidate_leads with RLS policies & performance indexes.
-- Idempotent: Safe to run on fresh or existing databases without error.
-- ==============================================================================

-- 1. Extend public.candidate_passes with lifecycle, reminder & digest preference columns
alter table public.candidate_passes add column if not exists expires_at timestamptz;
alter table public.candidate_passes add column if not exists upgrade_reminder_sent_at timestamptz;
alter table public.candidate_passes add column if not exists last_digest_sent_at timestamptz;
alter table public.candidate_passes add column if not exists target_roles text[] default array[]::text[];
alter table public.candidate_passes add column if not exists selected_categories text[] default array[]::text[];
alter table public.candidate_passes add column if not exists saved_job_ids text[] default array[]::text[];
alter table public.candidate_passes add column if not exists min_salary numeric default 0;
alter table public.candidate_passes add column if not exists preferred_location text default 'Worldwide';

-- Backfill expires_at for existing active 7-day starter passes if null
update public.candidate_passes
set expires_at = created_at + interval '7 days'
where plan = 'starter' and expires_at is null;

-- Performance indexes for cron queries on candidate_passes
create index if not exists idx_candidate_passes_status on public.candidate_passes (status);
create index if not exists idx_candidate_passes_plan_status on public.candidate_passes (plan, status);
create index if not exists idx_candidate_passes_expires_at on public.candidate_passes (expires_at);

-- 2. Create public.candidate_leads table for onboarding & abandoned checkout recovery
create table if not exists public.candidate_leads (
  id text primary key default ('lead_' || gen_random_uuid()),
  email text not null unique,
  source text not null default 'onboarding_step_8',
  status text not null default 'new' check (status in ('new', 'contacted', 'converted', 'unsubscribed')),
  target_roles text[] default array[]::text[],
  seniority text default 'Mid-level',
  min_salary numeric,
  work_type text,
  work_arrangement text,
  frustrations text[] default array[]::text[],
  platforms_tried text[] default array[]::text[],
  selected_plan text,
  job_id text,
  job_title text,
  company_name text,
  ml_visitor_id text,
  ml_session_id text,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

-- Ensure all columns exist on public.candidate_leads if table was created earlier
alter table public.candidate_leads add column if not exists source text default 'onboarding_step_8';
alter table public.candidate_leads add column if not exists status text default 'new';
alter table public.candidate_leads add column if not exists target_roles text[] default array[]::text[];
alter table public.candidate_leads add column if not exists seniority text default 'Mid-level';
alter table public.candidate_leads add column if not exists min_salary numeric;
alter table public.candidate_leads add column if not exists work_type text;
alter table public.candidate_leads add column if not exists work_arrangement text;
alter table public.candidate_leads add column if not exists frustrations text[] default array[]::text[];
alter table public.candidate_leads add column if not exists platforms_tried text[] default array[]::text[];
alter table public.candidate_leads add column if not exists selected_plan text;
alter table public.candidate_leads add column if not exists job_id text;
alter table public.candidate_leads add column if not exists job_title text;
alter table public.candidate_leads add column if not exists company_name text;
alter table public.candidate_leads add column if not exists ml_visitor_id text;
alter table public.candidate_leads add column if not exists ml_session_id text;
alter table public.candidate_leads add column if not exists created_at timestamptz default timezone('utc'::text, now()) not null;
alter table public.candidate_leads add column if not exists updated_at timestamptz default timezone('utc'::text, now()) not null;

-- Performance indexes for candidate_leads
create index if not exists idx_candidate_leads_email on public.candidate_leads (email);
create index if not exists idx_candidate_leads_status on public.candidate_leads (status);
create index if not exists idx_candidate_leads_source on public.candidate_leads (source);
create index if not exists idx_candidate_leads_created_at on public.candidate_leads (created_at desc);

-- 3. Row Level Security (RLS) for candidate_leads
-- Service role gets full access; server/anon clients may upsert leads without exposing public read access to PII
alter table public.candidate_leads enable row level security;

drop policy if exists "Service role full access on candidate_leads" on public.candidate_leads;
create policy "Service role full access on candidate_leads"
  on public.candidate_leads for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

drop policy if exists "Allow server insert on candidate_leads" on public.candidate_leads;
create policy "Allow server insert on candidate_leads"
  on public.candidate_leads for insert
  with check (true);

drop policy if exists "Allow server update on candidate_leads" on public.candidate_leads;
create policy "Allow server update on candidate_leads"
  on public.candidate_leads for update
  using (true)
  with check (true);
