-- Закрытие дня (CLAUDE.md, раздел 4).
--
-- Планирование живёт в TypeScript чистой функцией и покрыто тестами. Сюда
-- приходит уже готовый список записей — задача функции только записать его
-- так, чтобы выполнялись три требования:
--
--   * атомарность: записи и last_processed_date меняются одной транзакцией,
--     иначе сбой посередине оставил бы штрафы начисленными, а счётчик — нет,
--     и следующий заход начислил бы их снова;
--   * идемпотентность: ON CONFLICT DO NOTHING поверх entries_task_date_auto_uniq,
--     так что повторный вызов и два устройства одновременно не удвоят штраф;
--   * монотонность счётчика: greatest не даёт откатить last_processed_date
--     назад, если пользователь сменил таймзону на более западную.
--
-- Тело функции целиком — одна транзакция, отдельный BEGIN не нужен.

create or replace function public.close_days(
  p_entries        jsonb,
  p_last_processed date
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user     uuid := (select auth.uid());
  v_season   uuid;
  v_inserted integer := 0;
begin
  if v_user is null then
    raise exception 'Не авторизован';
  end if;

  select id into v_season
  from public.seasons
  where user_id = v_user and ended_at is null;

  if v_season is null then
    raise exception 'Нет активного сезона';
  end if;

  -- Составные внешние ключи (task_id, user_id) и (sphere_id, user_id) не дадут
  -- записать штраф на чужую задачу, даже если в json пришло что-то постороннее.
  with inserted as (
    insert into public.entries
      (user_id, sphere_id, task_id, season_id, date, status, xp_delta)
    select
      v_user,
      (item->>'sphereId')::uuid,
      (item->>'taskId')::uuid,
      v_season,
      (item->>'date')::date,
      (item->>'status')::public.entry_status,
      (item->>'xpDelta')::integer
    from jsonb_array_elements(coalesce(p_entries, '[]'::jsonb)) as item
    on conflict do nothing
    returning 1
  )
  select count(*) into v_inserted from inserted;

  update public.user_settings
  set last_processed_date = greatest(
        coalesce(last_processed_date, p_last_processed),
        p_last_processed
      )
  where user_id = v_user;

  return v_inserted;
end;
$$;

revoke all on function public.close_days(jsonb, date) from public;
revoke all on function public.close_days(jsonb, date) from anon;
grant execute on function public.close_days(jsonb, date) to authenticated;
