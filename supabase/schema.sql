-- ==============================================================================
-- CUBOIDAL V1 — PRODUCTION SUPABASE DATABASE SCHEMA
-- Realtime-enabled, RLS-secured schema for Universal Dictation & The Edit Layer
-- ==============================================================================

-- 1. Profiles Table (Synced with Supabase Auth)
create table if not exists public.profiles (
    id uuid references auth.users on delete cascade primary key,
    email text,
    full_name text,
    avatar_url text,
    tier text default 'free' check (tier in ('free', 'pro', 'enterprise')),
    words_dictated_total bigint default 0,
    words_dictated_month bigint default 0,
    created_at timestamptz default now(),
    updated_at timestamptz default now()
);

-- 2. Dictation & Edit History Table (Realtime Synced to Desktop Companion App)
create table if not exists public.dictation_history (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references auth.users on delete cascade not null,
    mode text not null check (mode in ('dictate', 'edit')),
    text text not null,
    original_text text,
    instruction text,
    word_count integer not null default 0,
    duration_ms integer default 0,
    created_at timestamptz default now()
);

-- 3. Personal Dictionary / Custom Vocabulary
create table if not exists public.custom_vocabulary (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references auth.users on delete cascade not null,
    word text not null,
    phonetic text,
    created_at timestamptz default now(),
    unique(user_id, word)
);

-- 4. Observability & Telemetry Logs
create table if not exists public.usage_telemetry (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references auth.users on delete cascade,
    event_type text not null,
    stt_latency_ms integer,
    llm_latency_ms integer,
    total_latency_ms integer,
    language_detected text,
    error_message text,
    created_at timestamptz default now()
);

-- 5. Automatically create profile on new user signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
    insert into public.profiles (id, email, full_name, avatar_url)
    values (
        new.id,
        new.email,
        coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
        coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture', '')
    );
    return new;
end;
$$ language plpgsql security definer;

-- Trigger to run handle_new_user
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- 6. Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.dictation_history enable row level security;
alter table public.custom_vocabulary enable row level security;
alter table public.usage_telemetry enable row level security;

-- Profiles Policies
create policy "Users can view own profile" on public.profiles
    for select using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles
    for update using (auth.uid() = id);

-- History Policies
create policy "Users can view own history" on public.dictation_history
    for select using (auth.uid() = user_id);
create policy "Users can insert own history" on public.dictation_history
    for insert with check (auth.uid() = user_id);
create policy "Users can delete own history" on public.dictation_history
    for delete using (auth.uid() = user_id);

-- Custom Vocabulary Policies
create policy "Users can view own vocabulary" on public.custom_vocabulary
    for select using (auth.uid() = user_id);
create policy "Users can insert own vocabulary" on public.custom_vocabulary
    for insert with check (auth.uid() = user_id);
create policy "Users can delete own vocabulary" on public.custom_vocabulary
    for delete using (auth.uid() = user_id);

-- Telemetry Policies
create policy "Users can insert telemetry" on public.usage_telemetry
    for insert with check (auth.uid() = user_id or auth.uid() is null);

-- 7. Enable Supabase Realtime for instant desktop sync
alter publication supabase_realtime add table public.dictation_history;
alter publication supabase_realtime add table public.custom_vocabulary;
