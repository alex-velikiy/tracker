-- Дневник: записи по дням, чтобы вернуться и понять, что происходило.
--
-- author отличает слова человека от наблюдений Claude: через полгода это
-- должно читаться однозначно, поэтому автор задаётся при создании и дальше не
-- меняется. Удаления нет, лишняя запись уходит в архив.

create table public.diary_entries (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users (id) on delete cascade,
  date        date        not null,
  author      text        not null default 'me',
  body        text        not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  archived_at timestamptz,

  constraint diary_entries_author_check check (author in ('me', 'claude')),
  constraint diary_entries_body_check check (length(trim(body)) > 0 and length(body) <= 4000)
);

create index diary_entries_user_date_idx on public.diary_entries (user_id, date desc, created_at desc);

create trigger diary_entries_touch_updated_at
  before update on public.diary_entries
  for each row execute function public.touch_updated_at();

create function public.keep_diary_author()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.author is distinct from old.author then
    raise exception 'Автора записи поменять нельзя';
  end if;
  return new;
end;
$$;

revoke all on function public.keep_diary_author() from public, anon, authenticated;

create trigger diary_entries_keep_author
  before update on public.diary_entries
  for each row execute function public.keep_diary_author();

-- Правки из чата можно вернуть, как и везде (миграция 21).
create trigger diary_entries_record_assistant_change
  after insert or update on public.diary_entries
  for each row execute function public.record_assistant_change();

alter table public.diary_entries enable row level security;

create policy "diary_entries_select_own" on public.diary_entries
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "diary_entries_insert_own" on public.diary_entries
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "diary_entries_update_own" on public.diary_entries
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.diary_entries from anon;
grant select, insert, update on public.diary_entries to authenticated;
