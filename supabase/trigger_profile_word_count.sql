-- ==============================================================================
-- Automated Word Count Sync Trigger for Supabase profiles table
-- Run this in Supabase SQL Editor
-- ==============================================================================

-- 1. Trigger Function: Atomically increments profiles table whenever a dictation/edit is saved
create or replace function public.increment_user_word_count()
returns trigger as $$
begin
    if new.user_id is not null then
        update public.profiles
        set 
            words_dictated_total = coalesce(words_dictated_total, 0) + coalesce(new.word_count, 0),
            words_dictated_month = coalesce(words_dictated_month, 0) + coalesce(new.word_count, 0),
            updated_at = now()
        where id = new.user_id;
    end if;
    return new;
end;
$$ language plpgsql security definer;

-- 2. Attach Trigger to dictation_history
drop trigger if exists on_dictation_history_inserted on public.dictation_history;
create trigger on_dictation_history_inserted
    after insert on public.dictation_history
    for each row execute function public.increment_user_word_count();

-- 3. Immediately backfill your past dictations into your profile row right now:
update public.profiles p
set 
    words_dictated_total = coalesce((select sum(word_count) from public.dictation_history where user_id = p.id), 0),
    words_dictated_month = coalesce((select sum(word_count) from public.dictation_history where user_id = p.id), 0);
