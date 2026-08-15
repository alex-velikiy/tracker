-- Этап 1: привилегии таблиц и bootstrap нового пользователя.

-- 1. Привилегии --------------------------------------------------------------
--
-- RLS фильтрует строки, но GRANT решает, доступна ли операция в принципе.
-- Supabase по умолчанию раздаёт в схеме public широкие права; сужаем их до
-- того же набора, что описан политиками, и полностью убираем anon.

revoke all on public.user_settings, public.seasons, public.spheres,
              public.tasks, public.entries
  from anon;

grant select, insert, update
  on public.user_settings, public.seasons, public.spheres, public.tasks
  to authenticated;

-- журнал append-only: ни update, ни delete
grant select, insert on public.entries to authenticated;


-- 2. updated_at на user_settings ---------------------------------------------

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger user_settings_touch_updated_at
  before update on public.user_settings
  for each row execute function public.touch_updated_at();


-- 3. Bootstrap нового пользователя -------------------------------------------
--
-- Создаём настройки по умолчанию и первый сезон сразу при регистрации.
--
-- Сезоны формально относятся к этапу 7, но entries.season_id объявлен NOT NULL:
-- иначе все записи журнала этапов 3-6 ушли бы без сезона, и правило «текущий XP
-- сферы = SUM(xp_delta) по активному сезону» пришлось бы чинить миграцией данных.
-- Этап 7 добавит к этому только UI, завершение сезона и ротацию.
--
-- last_processed_date остаётся null: закрытие дня (раздел 4) обязано увидеть
-- «первый запуск» и не начислять штрафы за прошлое.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.seasons (user_id, name, start_date, length_days)
  select new.id, 'Сезон 1', current_date, 90
  where not exists (
    select 1 from public.seasons
    where user_id = new.id and ended_at is null
  );

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
