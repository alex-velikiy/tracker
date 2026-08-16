-- Снятие отметки за день.
--
-- Одна запись делает сразу две вещи: обнуляет начисленное по задаче за этот
-- день и фиксирует, что день снова не отмечен. Отдельная компенсация не нужна —
-- xp_delta самой записи и есть компенсация.
--
-- ВАЖНО для этапа 4: 'cleared' — это «отметки нет», а не «день закрыт».
-- Закрытие дня, пропуская дни, по которым уже есть запись, должно учитывать
-- только full, min, missed и rest. День, с которого отметку сняли и не
-- поставили новую, обязан получить штраф на общих основаниях.

create or replace function public.clear_daily(
  p_task_id uuid,
  p_date    date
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
begin
  select * into v_task from public.tasks where id = p_task_id for update;

  if not found then
    raise exception 'Задача не найдена';
  end if;
  if v_task.kind <> 'daily' then
    raise exception 'Снимать отметку можно только у ежедневных задач';
  end if;

  select id into v_season
  from public.seasons
  where user_id = v_task.user_id and ended_at is null;

  if v_season is null then
    raise exception 'Нет активного сезона';
  end if;

  select coalesce(sum(xp_delta), 0) into v_current
  from public.entries
  where task_id = p_task_id and date = p_date;

  insert into public.entries
    (user_id, sphere_id, task_id, season_id, date, status, xp_delta, note)
  values
    (v_task.user_id, v_task.sphere_id, p_task_id, v_season, p_date,
     'cleared', -v_current, 'Отметка снята');
end;
$$;

revoke all on function public.clear_daily(uuid, date) from public;
revoke all on function public.clear_daily(uuid, date) from anon;
grant execute on function public.clear_daily(uuid, date) to authenticated;
