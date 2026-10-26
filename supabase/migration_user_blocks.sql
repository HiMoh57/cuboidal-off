-- ==============================================================================
-- CUBOIDAL V1 — USER BLOCKS & SNIPPETS SCHEMA
-- Enables Voice & Typed Shortcut Macro Expansion (Phase 4)
-- ==============================================================================

create table if not exists public.user_blocks (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references auth.users on delete cascade not null,
    trigger text not null,
    content text not null,
    category text default 'general',
    usage_count integer default 0,
    created_at timestamptz default now(),
    updated_at timestamptz default now(),
    unique(user_id, trigger)
);

-- Enable Realtime replication
alter publication supabase_realtime add table public.user_blocks;

-- Indexes for ultra-fast lookup
create index if not exists idx_user_blocks_user_id on public.user_blocks(user_id);
create index if not exists idx_user_blocks_trigger on public.user_blocks(trigger);

-- Enable Row Level Security (RLS)
alter table public.user_blocks enable row level security;

-- Policies
create policy "Users can view own blocks" on public.user_blocks
    for select using (auth.uid() = user_id);

create policy "Users can insert own blocks" on public.user_blocks
    for insert with check (auth.uid() = user_id);

create policy "Users can update own blocks" on public.user_blocks
    for update using (auth.uid() = user_id);

create policy "Users can delete own blocks" on public.user_blocks
    for delete using (auth.uid() = user_id);
