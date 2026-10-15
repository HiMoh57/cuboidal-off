-- ==============================================================================
-- Migration: Enable Guest / Local Desktop Support (Nullable user_id)
-- Run this in Supabase SQL Editor so desktop users can dictate immediately
-- ==============================================================================

-- 1. Drop not-null constraints on user_id
alter table public.dictation_history alter column user_id drop not null;
alter table public.custom_vocabulary alter column user_id drop not null;

-- 2. Update RLS policies to allow anon/authenticated access
drop policy if exists "Users can view own history" on public.dictation_history;
drop policy if exists "Users can insert own history" on public.dictation_history;
drop policy if exists "Users can delete own history" on public.dictation_history;

create policy "Users can view history" on public.dictation_history
    for select using (auth.uid() = user_id or user_id is null);

create policy "Users can insert history" on public.dictation_history
    for insert with check (auth.uid() = user_id or user_id is null);

create policy "Users can delete history" on public.dictation_history
    for delete using (auth.uid() = user_id or user_id is null);

-- Custom vocabulary policies
drop policy if exists "Users can view own vocabulary" on public.custom_vocabulary;
drop policy if exists "Users can insert own vocabulary" on public.custom_vocabulary;
drop policy if exists "Users can delete own vocabulary" on public.custom_vocabulary;

create policy "Users can view vocabulary" on public.custom_vocabulary
    for select using (auth.uid() = user_id or user_id is null);

create policy "Users can insert vocabulary" on public.custom_vocabulary
    for insert with check (auth.uid() = user_id or user_id is null);

create policy "Users can delete vocabulary" on public.custom_vocabulary
    for delete using (auth.uid() = user_id or user_id is null);
