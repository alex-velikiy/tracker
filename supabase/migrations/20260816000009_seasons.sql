-- Завершение сезона (CLAUDE.md, раздел 3.4).
--
-- Закрыть текущий и открыть следующий нужно одной транзакцией: частичный
-- уникальный индекс seasons_one_active_per_user разрешает ровно один активный
-- сезон, поэтому вставка до закрытия упала бы, а закрытие без вставки оставило
-- бы пользователя без сезона — отмечаться стало бы некуда.

create or replace function public.end_season(
  p_name        text,
  p_length_days integer,
  p_start_date  date
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user    uuid := (select auth.uid());
  v_current uuid;
  v_next    uuid;
begin
  if v_user is null then
    raise exception 'Не авторизован';
  end if;

  if length(btrim(coalesce(p_name, ''))) = 0 then
    raise exception 'У сезона должно быть название';
  end if;

  if p_length_days is null or p_length_days < 1 then
    raise exception 'Длина сезона должна быть положительной';
  end if;

  -- FOR UPDATE: два устройства, нажавшие «завершить» одновременно, не должны
  -- создать два новых сезона.
  select id into v_current
  from public.seasons
  where user_id = v_user and ended_at is null
  for update;

  if v_current is not null then
    update public.seasons set ended_at = now() where id = v_current;
  end if;

  insert into public.seasons (user_id, name, start_date, length_days)
  values (v_user, btrim(p_name), p_start_date, p_length_days)
  returning id into v_next;

  return v_next;
end;
$$;

revoke all on function public.end_season(text, integer, date) from public;
revoke all on function public.end_season(text, integer, date) from anon;
grant execute on function public.end_season(text, integer, date) to authenticated;
