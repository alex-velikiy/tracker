-- Этап 3: отметки и журнал.

-- 1. Уникальный индекс сужается до автоматических статусов ---------------------
--
-- Индекс заводился как защита от двойного начисления штрафа при открытии
-- приложения с двух устройств — то есть ради missed и rest, которые пишет
-- закрытие дня. Ручные отметки full и min он заодно делал неисправимыми:
-- промах по кнопке нечем было переписать, потому что UPDATE и DELETE у
-- entries запрещены политиками.
--
-- Теперь ручная отметка может повторяться, а переотметка пишет компенсирующую
-- запись на минус уже начисленного. Журнал остаётся строго append-only,
-- сумма XP сходится, а состояние дня берётся из последней записи.

drop index if exists public.entries_task_date_uniq;

create unique index entries_task_date_auto_uniq
  on public.entries (task_id, date)
  where status in ('missed', 'rest');


-- 2. Отметка ежедневной задачи ------------------------------------------------

create or replace function public.mark_daily(
  p_task_id uuid,
  p_date    date,
  p_status  public.entry_status
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_task    public.tasks%rowtype;
  v_season  uuid;
  v_current integer;
  v_delta   integer;
begin
  if p_status not in ('full', 'min') then
    raise exception 'Отметить можно только как full или min';
  end if;

  -- FOR UPDATE сериализует одновременные нажатия с двух устройств: без
  -- блокировки оба увидели бы «ещё не отмечено» и начислили XP дважды.
  select * into v_task from public.tasks where id = p_task_id for update;

  if not found then
    raise exception 'Задача не найдена';
  end if;
  if v_task.kind <> 'daily' then
    raise exception 'Отмечать по дням можно только ежедневные задачи';
  end if;
  if v_task.archived_at is not null then
    raise exception 'Задача в архиве';
  end if;

  select id into v_season
  from public.seasons
  where user_id = v_task.user_id and ended_at is null;

  if v_season is null then
    raise exception 'Нет активного сезона';
  end if;

  v_delta := case when p_status = 'full' then v_task.xp_full else v_task.xp_min end;

  if v_delta is null then
    raise exception 'У задачи не задана минимальная версия';
  end if;

  -- Всё, что уже начислено по этой задаче за этот день, включая штраф от
  -- закрытия дня и прошлые переотметки.
  select coalesce(sum(xp_delta), 0) into v_current
  from public.entries
  where task_id = p_task_id and date = p_date;

  if v_current <> 0 then
    insert into public.entries
      (user_id, sphere_id, task_id, season_id, date, status, xp_delta, note)
    values
      (v_task.user_id, v_task.sphere_id, p_task_id, v_season, p_date,
       'adjustment', -v_current, 'Переотметка');
  end if;

  insert into public.entries
    (user_id, sphere_id, task_id, season_id, date, status, xp_delta)
  values
    (v_task.user_id, v_task.sphere_id, p_task_id, v_season, p_date, p_status, v_delta);
end;
$$;


-- 3. Отметка разового события -------------------------------------------------

create or replace function public.mark_adhoc(
  p_task_id uuid,
  p_date    date
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_task   public.tasks%rowtype;
  v_season uuid;
  v_count  integer;
begin
  select * into v_task from public.tasks where id = p_task_id for update;

  if not found then
    raise exception 'Событие не найдено';
  end if;
  if v_task.kind <> 'adhoc' then
    raise exception 'Это не разовое событие';
  end if;
  if v_task.archived_at is not null then
    raise exception 'Событие в архиве';
  end if;

  select id into v_season
  from public.seasons
  where user_id = v_task.user_id and ended_at is null;

  if v_season is null then
    raise exception 'Нет активного сезона';
  end if;

  -- Кап не даёт фармить XP повторением одного действия. Проверка под той же
  -- блокировкой строки задачи, что и вставка, поэтому обойти её частыми
  -- нажатиями нельзя.
  if v_task.daily_cap is not null then
    select count(*) into v_count
    from public.entries
    where task_id = p_task_id and date = p_date and status = 'adhoc';

    if v_count >= v_task.daily_cap then
      raise exception 'Лимит на сегодня исчерпан: % из %', v_count, v_task.daily_cap;
    end if;
  end if;

  insert into public.entries
    (user_id, sphere_id, task_id, season_id, date, status, xp_delta)
  values
    (v_task.user_id, v_task.sphere_id, p_task_id, v_season, p_date, 'adhoc', v_task.xp_value);
end;
$$;


-- 4. Права --------------------------------------------------------------------
--
-- security invoker: функции работают от имени вызывающего, все проверки RLS
-- остаются в силе. Права по умолчанию раздаются PUBLIC, поэтому сужаем.

revoke all on function public.mark_daily(uuid, date, public.entry_status) from public;
revoke all on function public.mark_adhoc(uuid, date) from public;

grant execute on function public.mark_daily(uuid, date, public.entry_status) to authenticated;
grant execute on function public.mark_adhoc(uuid, date) to authenticated;
