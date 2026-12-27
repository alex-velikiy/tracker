-- Claude управляет трекером целиком, и каждое его изменение можно вернуть.
--
-- Миграция 20 разрешала из чата только отметки, замеры, суммы и план. Теперь
-- человек просит менять голосом всё, что меняется на сайте: привычки, сферы,
-- показатели, цели, книги, места в финансах, программу, разбор недели.
-- Закрытыми остаются ключи WHOOP и Apple Health, настройки времени и запуск
-- нового сезона (обнуляет счётчики и не отменяется).
--
-- Раз прав больше, нужна отмена. Триггер записывает каждую правку, сделанную
-- токеном приложения, — «было» и «стало» целиком. Пишет база, а не код
-- инструментов: пропустить или подделать запись нельзя.


-- 1. Права -----------------------------------------------------------------------

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'spheres', 'metrics', 'goals', 'books', 'finance_accounts', 'finance_holdings',
    'weekly_reviews', 'workout_days', 'workout_exercises', 'workout_sets', 'tasks'
  ] loop
    execute format('drop policy %I on public.%I', v_table || '_insert_direct_only', v_table);
    execute format('drop policy %I on public.%I', v_table || '_update_direct_only', v_table);
  end loop;
end;
$$;

-- Сезон можно переименовать и продлить, но не закрыть: новый сезон приложению
-- не создать, и закрытие оставило бы трекер без сезона.
drop policy "seasons_update_direct_only" on public.seasons;
create policy "seasons_update_not_closing" on public.seasons
  as restrictive for update to authenticated
  using ((select public.is_direct_session()) or ended_at is null)
  with check ((select public.is_direct_session()) or ended_at is null);


-- 2. Что изменил Claude -------------------------------------------------------------

create table public.assistant_changes (
  id         bigint      generated always as identity primary key,
  user_id    uuid        not null references auth.users (id) on delete cascade,
  -- один вызов инструмента — одна отмена, даже если он тронул несколько строк
  call_id    uuid        not null,
  table_name text        not null,
  row_id     uuid        not null,
  -- null — строки не было, её создал этот вызов
  before     jsonb,
  after      jsonb       not null,
  created_at timestamptz not null default now(),
  undone_at  timestamptz
);

create index assistant_changes_user_call_idx on public.assistant_changes (user_id, call_id);
create index assistant_changes_user_created_idx on public.assistant_changes (user_id, created_at desc);

alter table public.assistant_changes enable row level security;

create policy "assistant_changes_select_own" on public.assistant_changes
  for select to authenticated using ((select auth.uid()) = user_id);

-- Вставляет только триггер, меняет только функция отмены.
revoke all on public.assistant_changes from anon, authenticated;
grant select on public.assistant_changes to authenticated;

alter table public.assistant_log add column call_id uuid;


create function public.record_assistant_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_call   uuid;
  v_before jsonb;
  v_after  jsonb := to_jsonb(new);
begin
  -- Правки с сайта сюда не попадают: там человек видит, что делает.
  if (auth.jwt() ->> 'client_id') is null then
    return null;
  end if;
  if coalesce(current_setting('tracker.undoing', true), '') = '1' then
    return null;
  end if;

  if tg_op = 'UPDATE' then
    v_before := to_jsonb(old);
    if (v_before - 'updated_at') = (v_after - 'updated_at') then
      return null;
    end if;
  end if;

  begin
    v_call := (nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-tracker-call')::uuid;
  exception when others then
    v_call := null;
  end;

  insert into public.assistant_changes (user_id, call_id, table_name, row_id, before, after)
  values (new.user_id, coalesce(v_call, gen_random_uuid()), tg_table_name, new.id, v_before, v_after);

  return null;
end;
$$;

revoke all on function public.record_assistant_change() from public, anon, authenticated;

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'spheres', 'tasks', 'entries', 'seasons', 'metrics', 'metric_values', 'goals', 'plan_items',
    'books', 'finance_accounts', 'finance_holdings', 'finance_balances', 'weekly_reviews',
    'workout_days', 'workout_exercises', 'workout_sets'
  ] loop
    execute format(
      'create trigger %I after insert or update on public.%I
         for each row execute function public.record_assistant_change()',
      v_table || '_record_assistant_change', v_table);
  end loop;
end;
$$;


-- 3. Отмена ----------------------------------------------------------------------------
--
-- Возвращает всё, что изменил один вызов, одной транзакцией:
--   * правка — строка снова такая, какой была;
--   * новая привычка, цель, место — уходит в архив, как на сайте;
--   * новый замер, сумма, подход, книга, разбор — строка убирается: до вызова
--     её не было, а архива у этих таблиц нет. Копия остаётся в assistant_changes;
--   * отметки и события — компенсирующие записи, журнал XP только дописывается.
--
-- Если после вызова то же самое поменяли ещё раз, отмена отказывается: иначе
-- она молча стёрла бы более свежее решение человека.
--
-- security definer нужен ради удаления и записи в assistant_changes. Поэтому
-- владелец проверяется в каждом запросе, а имена таблиц берутся только из
-- журнала, который пишет триггер.

create function public.undo_assistant_call(p_call_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user    uuid := (select auth.uid());
  v_change  public.assistant_changes%rowtype;
  v_current jsonb;
  v_columns text;
  v_count   integer := 0;
  v_day     record;
  v_event   record;
  v_prev    public.entry_status;
  v_at      timestamptz;
begin
  if v_user is null then
    raise exception 'Не авторизован';
  end if;

  perform 1 from public.assistant_changes
  where user_id = v_user and call_id = p_call_id and undone_at is null
  for update;
  if not found then
    raise exception 'Отменять нечего: это уже вернули или такой записи нет';
  end if;

  perform set_config('tracker.undoing', '1', true);

  -- Обычные строки — от последней правки к первой.
  for v_change in
    select * from public.assistant_changes
    where user_id = v_user and call_id = p_call_id and undone_at is null and table_name <> 'entries'
    order by id desc
  loop
    execute format('select to_jsonb(t) from public.%I t where t.id = $1 and t.user_id = $2 for update', v_change.table_name)
      into v_current using v_change.row_id, v_user;

    if v_current is null or (v_current - 'updated_at') is distinct from (v_change.after - 'updated_at') then
      raise exception 'После этого уже меняли то же самое — верни вручную';
    end if;

    if v_change.before is not null then
      select string_agg(format('%1$I = r.%1$I', a.attname), ', ') into v_columns
      from pg_catalog.pg_attribute a
      where a.attrelid = format('public.%I', v_change.table_name)::regclass
        and a.attnum > 0 and not a.attisdropped
        and a.attname not in ('id', 'user_id', 'created_at', 'updated_at');

      execute format(
        'update public.%1$I t set %2$s from jsonb_populate_record(null::public.%1$I, $1) r
          where t.id = $2 and t.user_id = $3', v_change.table_name, v_columns)
        using v_change.before, v_change.row_id, v_user;
    elsif v_change.table_name in ('metric_values', 'finance_balances', 'workout_sets', 'weekly_reviews', 'books') then
      execute format('delete from public.%I where id = $1 and user_id = $2', v_change.table_name)
        using v_change.row_id, v_user;
    else
      execute format('update public.%I set archived_at = now() where id = $1 and user_id = $2', v_change.table_name)
        using v_change.row_id, v_user;
      if v_change.table_name in ('tasks', 'spheres') then
        execute format('update public.%I set is_active = false where id = $1 and user_id = $2', v_change.table_name)
          using v_change.row_id, v_user;
      end if;
    end if;
    v_count := v_count + 1;
  end loop;

  -- Привычки: по каждому дню вернуть прежние XP и прежний статус.
  for v_day in
    select e.task_id, e.date, min(e.created_at) as first_at, max(e.created_at) as last_at,
           sum(e.xp_delta)::integer as xp, min(e.sphere_id::text)::uuid as sphere_id,
           min(e.season_id::text)::uuid as season_id, array_agg(e.id) as ids
    from public.entries e
    join public.tasks k on k.id = e.task_id and k.kind = 'daily'
    where e.user_id = v_user and e.id in (
      select row_id from public.assistant_changes
      where user_id = v_user and call_id = p_call_id and undone_at is null and table_name = 'entries')
    group by e.task_id, e.date
  loop
    -- та же блокировка, что у mark_daily: параллельная отметка подождёт
    perform 1 from public.tasks where id = v_day.task_id for update;

    if exists (
      select 1 from public.entries
      where user_id = v_user and task_id = v_day.task_id and date = v_day.date
        and created_at >= v_day.last_at and id <> all (v_day.ids)
    ) then
      raise exception 'После этого привычку уже отмечали иначе — поправь отметку вручную';
    end if;

    select status into v_prev from public.entries
    where user_id = v_user and task_id = v_day.task_id and date = v_day.date
      and created_at < v_day.first_at and status in ('full', 'min', 'missed', 'rest', 'cleared')
    order by created_at desc limit 1;

    v_at := clock_timestamp();
    insert into public.entries (user_id, sphere_id, task_id, season_id, date, status, xp_delta, note, created_at)
    values (v_user, v_day.sphere_id, v_day.task_id, v_day.season_id, v_day.date, 'cleared', -v_day.xp, 'Отмена записи из чата', v_at);

    -- Прежний статус пишется следом с нулём XP. Пропуск и отдых не
    -- повторяются: их уникальный индекс защищает от двойного штрафа, а XP и
    -- так уже вернулись к прежним.
    if v_prev in ('full', 'min') then
      insert into public.entries (user_id, sphere_id, task_id, season_id, date, status, xp_delta, note, created_at)
      values (v_user, v_day.sphere_id, v_day.task_id, v_day.season_id, v_day.date, v_prev, 0, 'Отмена записи из чата', v_at + interval '1 millisecond');
    end if;
    v_count := v_count + 1;
  end loop;

  -- Разовые события и их отмены — запись с обратным знаком.
  for v_event in
    select e.* from public.entries e
    join public.tasks k on k.id = e.task_id and k.kind = 'adhoc'
    where e.user_id = v_user and e.id in (
      select row_id from public.assistant_changes
      where user_id = v_user and call_id = p_call_id and undone_at is null and table_name = 'entries')
    order by e.created_at desc
  loop
    insert into public.entries (user_id, sphere_id, task_id, season_id, date, status, xp_delta, note, created_at)
    values (
      v_user, v_event.sphere_id, v_event.task_id, v_event.season_id, v_event.date,
      case when v_event.status = 'adhoc' then 'adjustment' else 'adhoc' end::public.entry_status,
      -v_event.xp_delta,
      -- по этой пометке сайт понимает, что событие отменено (lib/scoring/events.ts)
      case when v_event.status = 'adhoc' then 'Отмена разового события' end,
      clock_timestamp());
    v_count := v_count + 1;
  end loop;

  update public.assistant_changes set undone_at = now()
  where user_id = v_user and call_id = p_call_id and undone_at is null;

  perform set_config('tracker.undoing', '', true);
  return v_count;
end;
$$;

revoke all on function public.undo_assistant_call(uuid) from public, anon;
grant execute on function public.undo_assistant_call(uuid) to authenticated;
