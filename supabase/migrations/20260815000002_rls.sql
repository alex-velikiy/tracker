-- Этап 1: Row Level Security.
--
-- Принцип: пользователь видит и меняет только свои строки. auth.uid() обёрнут
-- в (select ...) — это документированная оптимизация Supabase: uid вычисляется
-- один раз на запрос, а не на каждую строку.
--
-- Отдельно важно, каких политик здесь НЕТ. При включённом RLS отсутствие
-- политики означает запрет, поэтому два продуктовых правила из CLAUDE.md
-- гарантируются базой, а не дисциплиной кода:
--   * entries — только select и insert. Журнал append-only (раздел 3.3),
--     откат делается компенсирующей записью;
--   * spheres / tasks / seasons — без delete. Данные не удаляются физически
--     (раздел 7), архивирование идёт через archived_at.

alter table public.user_settings enable row level security;
alter table public.seasons       enable row level security;
alter table public.spheres       enable row level security;
alter table public.tasks         enable row level security;
alter table public.entries       enable row level security;


-- user_settings -------------------------------------------------------------

create policy "user_settings_select_own" on public.user_settings
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "user_settings_insert_own" on public.user_settings
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- using + with check: без with check строку можно было бы переписать
-- на чужой user_id
create policy "user_settings_update_own" on public.user_settings
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);


-- seasons -------------------------------------------------------------------

create policy "seasons_select_own" on public.seasons
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "seasons_insert_own" on public.seasons
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "seasons_update_own" on public.seasons
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);


-- spheres -------------------------------------------------------------------

create policy "spheres_select_own" on public.spheres
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "spheres_insert_own" on public.spheres
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "spheres_update_own" on public.spheres
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);


-- tasks ---------------------------------------------------------------------

create policy "tasks_select_own" on public.tasks
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "tasks_insert_own" on public.tasks
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "tasks_update_own" on public.tasks
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);


-- entries -------------------------------------------------------------------

create policy "entries_select_own" on public.entries
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "entries_insert_own" on public.entries
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- update / delete политик нет намеренно: журнал append-only.
