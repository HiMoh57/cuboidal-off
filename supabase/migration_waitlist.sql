-- ==============================================================================
-- CUBOIDAL V1 — WAITLIST & LEADS SCHEMA
-- Run this in Supabase SQL Editor (Dashboard -> SQL Editor -> New Query -> Run)
-- ==============================================================================

create table if not exists public.waitlist (
    id uuid primary key default gen_random_uuid(),
    email text not null,
    source text default 'landing_pro_card',
    created_at timestamptz default now()
);

-- Enable Row Level Security (RLS)
alter table public.waitlist enable row level security;

-- 1. Allow any visitor on the website to submit their email
drop policy if exists "Allow anonymous waitlist signups" on public.waitlist;
create policy "Allow anonymous waitlist signups"
    on public.waitlist
    for insert
    to anon, authenticated
    with check (true);

-- 2. Only project admins / service_role can view or export waitlist emails
drop policy if exists "Only service role can view waitlist" on public.waitlist;
create policy "Only service role can view waitlist"
    on public.waitlist
    for select
    to service_role
    using (true);

-- Optional: Create index on email for quick lookups
create index if not exists idx_waitlist_email on public.waitlist(email);
