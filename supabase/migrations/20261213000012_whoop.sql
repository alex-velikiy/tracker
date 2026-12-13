-- WHOOP: подключение браслета и автоматические показатели.
--
-- Данные WHOOP (восстановление, пульс покоя, HRV, сон, нагрузка) пишутся в те
-- же metric_values, что и ручной ввод: на обзоре это обычные показатели со
-- своими графиками и целями. Отличие одно — у такого показателя есть
-- источник, и синхронизация находит его по паре (source, source_key).
--
-- XP за эти значения не начисляется, как и за любые показатели (CLAUDE.md,
-- раздел 7).


-- 1. Источник у показателя ----------------------------------------------------

alter table public.metrics
  add column source     text,
  add column source_key text;

alter table public.metrics
  add constraint metrics_source_check check (source is null or source in ('whoop')),
  -- источник и ключ задаются только вместе
  add constraint metrics_source_pair_check check ((source is null) = (source_key is null)),
  add constraint metrics_source_key_check check (source_key is null or length(source_key) <= 40);

-- Один показатель на ключ источника. В индекс попадают и архивные: показатель,
-- который пользователь убрал в архив, синхронизация не создаёт заново.
create unique index metrics_user_source_key_idx
  on public.metrics (user_id, source, source_key)
  where source is not null;


-- 2. Подключение WHOOP --------------------------------------------------------
--
-- Токены OAuth. Access token живёт около часа, refresh token меняется при
-- каждом обновлении (WHOOP их ротирует), поэтому хранится последний выданный.
-- Отключение не удаляет строку: токены стираются, ставится disconnected_at.

create table public.whoop_connections (
  user_id         uuid        primary key references auth.users (id) on delete cascade,
  whoop_user_id   bigint,
  access_token    text        not null default '',
  refresh_token   text        not null default '',
  expires_at      timestamptz not null default now(),
  scope           text        not null default '',
  connected_at    timestamptz not null default now(),
  last_synced_at  timestamptz,
  last_error      text,
  disconnected_at timestamptz,
  updated_at      timestamptz not null default now(),

  constraint whoop_connections_error_check check (last_error is null or length(last_error) <= 500)
);

create trigger whoop_connections_touch_updated_at
  before update on public.whoop_connections
  for each row execute function public.touch_updated_at();


-- 3. RLS ----------------------------------------------------------------------

alter table public.whoop_connections enable row level security;

create policy "whoop_connections_select_own" on public.whoop_connections
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "whoop_connections_insert_own" on public.whoop_connections
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "whoop_connections_update_own" on public.whoop_connections
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.whoop_connections from anon;
grant select, insert, update on public.whoop_connections to authenticated;
