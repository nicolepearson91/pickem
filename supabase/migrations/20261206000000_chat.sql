-- Chat room: one group chat for everyone in the pool. Only adds a new table; safe to run more than once.
-- Players post and delete through the app's server, which checks they're in the pool.
-- Row security lets pool members read messages (needed for live updates); only the server can write.

create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_created_at on public.chat_messages (created_at desc);
alter table public.chat_messages enable row level security;

drop policy if exists "chat read" on public.chat_messages;
create policy "chat read" on public.chat_messages for select to authenticated using (public.is_member());

-- Live updates: new and deleted messages show up without refreshing.
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages') then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end $$;
