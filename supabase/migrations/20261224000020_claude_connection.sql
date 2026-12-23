-- Подключение Claude: запись в трекер из чата.
--
-- Claude входит через сервер OAuth самого Supabase и получает токен
-- пользователя. В таком токене есть client_id — номер приложения; в обычном
-- входе на сайт его нет. По нему база отличает Claude от самого человека и
-- даёт меньше прав:
--   * ключи WHOOP и Apple Health не видны совсем;
--   * настройки, сферы, веса событий, показатели, цели, места в финансах,
--     программа тренировок — только чтение;
--   * писать можно отметки, замеры, суммы, пункты плана и журнал ниже.
-- Политики restrictive: они сужают существующие «только свои строки», а не
-- заменяют их. Обычный вход на сайт не меняется.


-- 1. Прямой ли это вход ---------------------------------------------------------

create function public.is_direct_session()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select (auth.jwt() ->> 'client_id') is null
$$;

revoke all on function public.is_direct_session() from public, anon;
grant execute on function public.is_direct_session() to authenticated;


-- 2. Ключи: приложениям не видны --------------------------------------------------

create policy "whoop_connections_direct_only" on public.whoop_connections
  as restrictive for all to authenticated
  using ((select public.is_direct_session()))
  with check ((select public.is_direct_session()));

create policy "health_tokens_direct_only" on public.health_tokens
  as restrictive for all to authenticated
  using ((select public.is_direct_session()))
  with check ((select public.is_direct_session()));


-- 3. Настройка системы: приложениям только чтение -----------------------------------

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'user_settings', 'seasons', 'spheres', 'metrics', 'goals', 'books',
    'finance_accounts', 'finance_holdings', 'finance_flows', 'weekly_reviews',
    'workout_days', 'workout_exercises', 'workout_sets'
  ] loop
    execute format(
      'create policy %I on public.%I as restrictive for insert to authenticated
         with check ((select public.is_direct_session()))',
      v_table || '_insert_direct_only', v_table);
    execute format(
      'create policy %I on public.%I as restrictive for update to authenticated
         using ((select public.is_direct_session()))
         with check ((select public.is_direct_session()))',
      v_table || '_update_direct_only', v_table);
  end loop;
end;
$$;

-- События отдельно: mark_daily и mark_adhoc берут строку события под
-- блокировку (select … for update), а для неё нужна проверка using политики
-- update. Поэтому using пропускает, а саму правку не даёт with check.
create policy "tasks_insert_direct_only" on public.tasks
  as restrictive for insert to authenticated
  with check ((select public.is_direct_session()));

create policy "tasks_update_direct_only" on public.tasks
  as restrictive for update to authenticated
  using (true)
  with check ((select public.is_direct_session()));


-- 4. Что записано из чата -----------------------------------------------------------
--
-- Голос распознаётся с ошибками, поэтому каждая запись видна в «Настройках»:
-- что было и что стало. Только добавление, как у журнала XP.

create table public.assistant_log (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null references auth.users (id) on delete cascade,
  summary    text        not null,
  created_at timestamptz not null default now(),

  constraint assistant_log_summary_check check (char_length(summary) between 1 and 500)
);

create index assistant_log_user_created_idx on public.assistant_log (user_id, created_at desc);

alter table public.assistant_log enable row level security;

create policy "assistant_log_select_own" on public.assistant_log
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "assistant_log_insert_own" on public.assistant_log
  for insert to authenticated with check ((select auth.uid()) = user_id);

revoke all on public.assistant_log from anon, authenticated;
grant select, insert on public.assistant_log to authenticated;
