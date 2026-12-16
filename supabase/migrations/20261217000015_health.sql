-- Apple Health: еда, шаги и другие данные с iPhone.
--
-- Веб-сайт не может читать Apple Health сам. Поэтому данные присылает быстрая
-- команда на iPhone (приложение «Команды»): раз в день берёт из Здоровья
-- калории, белки и т. п. (их туда пишет Yazio) и отправляет на /api/health.
-- Вход по личному ключу: в базе лежит только его SHA-256, сам ключ человек
-- видит один раз, когда создаёт.
--
-- Значения пишутся в metric_values, как у WHOOP: на обзоре это обычные
-- показатели с источником 'health'. XP за них не начисляется.


-- 1. Новый источник у показателей ---------------------------------------------

alter table public.metrics drop constraint metrics_source_check;
alter table public.metrics
  add constraint metrics_source_check check (source is null or source in ('whoop', 'health'));


-- 2. Ключ для iPhone ----------------------------------------------------------
--
-- Один действующий ключ на пользователя. Новый ключ заменяет старый: старая
-- команда на телефоне перестаёт работать.

create table public.health_tokens (
  user_id      uuid        primary key references auth.users (id) on delete cascade,
  token_hash   text        not null,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,

  constraint health_tokens_hash_check check (token_hash ~ '^[0-9a-f]{64}$')
);

create unique index health_tokens_hash_idx on public.health_tokens (token_hash);

alter table public.health_tokens enable row level security;

create policy "health_tokens_select_own" on public.health_tokens
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "health_tokens_insert_own" on public.health_tokens
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "health_tokens_update_own" on public.health_tokens
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.health_tokens from anon;
grant select, insert, update on public.health_tokens to authenticated;


-- 3. Приём данных ---------------------------------------------------------------
--
-- Вызывается с сайта без сессии пользователя (запрос приходит с iPhone),
-- поэтому security definer: функция сама находит владельца по хэшу ключа и
-- пишет только в его показатели. Названия и единицы для новых показателей
-- передаёт сервер из своего каталога (lib/health/catalog.ts); здесь — только
-- проверки, чтобы ключ не давал больше, чем запись своих замеров.
--
-- p_values: [{ "key": "calories", "name": "Калории", "unit": "ккал",
--              "color": "#0ea5e9", "value": 2134 }]
-- p_date: день замеров; null — сегодня по часам пользователя (день в Здоровье
-- календарный, час смены дня трекера тут ни при чём).

create function public.ingest_health(p_token text, p_date date, p_values jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user      uuid;
  v_tz        text;
  v_today     date;
  v_date      date;
  v_item      jsonb;
  v_key       text;
  v_value     numeric;
  v_metric_id uuid;
  v_archived  timestamptz;
  v_order     integer;
  v_saved     integer := 0;
begin
  if p_token is null or length(p_token) < 20 or length(p_token) > 200 then
    raise exception 'invalid token' using errcode = '28000';
  end if;

  select user_id into v_user
    from public.health_tokens
    where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if v_user is null then
    raise exception 'invalid token' using errcode = '28000';
  end if;

  select timezone into v_tz from public.user_settings where user_id = v_user;
  v_today := (now() at time zone coalesce(v_tz, 'UTC'))::date;
  v_date := coalesce(p_date, v_today);
  if v_date < v_today - 30 or v_date > v_today + 1 then
    raise exception 'date out of range' using errcode = '22023';
  end if;

  if jsonb_typeof(p_values) <> 'array' or jsonb_array_length(p_values) > 20 then
    raise exception 'invalid values' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(p_values) loop
    v_key := v_item->>'key';
    v_value := (v_item->>'value')::numeric;
    if v_key is null or v_key !~ '^[a-z_]{1,40}$' or v_value is null
       or v_value < 0 or v_value >= 1000000 then
      raise exception 'invalid value' using errcode = '22023';
    end if;

    select id, archived_at into v_metric_id, v_archived
      from public.metrics
      where user_id = v_user and source = 'health' and source_key = v_key;

    if v_metric_id is null then
      select coalesce(max(sort_order), -1) + 1 into v_order
        from public.metrics where user_id = v_user;
      insert into public.metrics
          (user_id, name, unit, color, sort_order, quick_entry, source, source_key)
        values (
          v_user, v_item->>'name', coalesce(v_item->>'unit', ''), v_item->>'color',
          v_order, false, 'health', v_key
        )
        returning id into v_metric_id;
    elsif v_archived is not null then
      -- показатель убран в архив — значит, он не нужен
      continue;
    end if;

    insert into public.metric_values (user_id, metric_id, date, value)
      values (v_user, v_metric_id, v_date, v_value)
      on conflict (metric_id, date) do update set value = excluded.value;
    v_saved := v_saved + 1;
  end loop;

  update public.health_tokens set last_used_at = now() where user_id = v_user;
  return v_saved;
end;
$$;

revoke all on function public.ingest_health(text, date, jsonb) from public;
grant execute on function public.ingest_health(text, date, jsonb) to anon, authenticated;
