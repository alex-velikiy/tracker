-- Тренировки: программа по дням недели и журнал подходов.
--
-- Программа — это дни недели (понедельник — «Верх тела») и упражнения в них
-- с числом подходов и целью («5–8», «30 сек»). Пользователь сам пишет её
-- текстом на странице «Спорт», ничего не зашито. В тренировку он вписывает,
-- сколько сделал в каждом подходе, и ставит галочку.
--
-- XP за подходы не начисляется: для XP есть привычка в чек-листе, а журнал
-- подходов — это замер, как показатели (CLAUDE.md, раздел 7).


-- 1. Дни программы ----------------------------------------------------------

create table public.workout_days (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users (id) on delete cascade,
  -- 1 — понедельник … 7 — воскресенье (ISO)
  weekday     smallint    not null,
  title       text        not null,
  sort_order  integer     not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  archived_at timestamptz,

  constraint workout_days_weekday_check check (weekday between 1 and 7),
  constraint workout_days_title_check   check (length(btrim(title)) between 1 and 80),
  constraint workout_days_id_user_id_key unique (id, user_id)
);

-- В действующей программе на день недели одна тренировка.
create unique index workout_days_user_weekday_idx
  on public.workout_days (user_id, weekday)
  where archived_at is null;

create trigger workout_days_touch_updated_at
  before update on public.workout_days
  for each row execute function public.touch_updated_at();


-- 2. Упражнения -------------------------------------------------------------

create table public.workout_exercises (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users (id) on delete cascade,
  day_id      uuid        not null,
  name        text        not null,
  sets        smallint    not null default 1,
  -- цель на подход как её пишет человек: «5–8», «макс», «30 сек»
  target      text,
  note        text,
  sort_order  integer     not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  archived_at timestamptz,

  constraint workout_exercises_name_check   check (length(btrim(name)) between 1 and 80),
  constraint workout_exercises_sets_check   check (sets between 1 and 10),
  constraint workout_exercises_target_check check (target is null or length(target) <= 40),
  constraint workout_exercises_note_check   check (note is null or length(note) <= 200),
  constraint workout_exercises_day_fk foreign key (day_id, user_id)
    references public.workout_days (id, user_id),
  constraint workout_exercises_id_user_id_key unique (id, user_id)
);

create index workout_exercises_day_idx on public.workout_exercises (day_id);

create trigger workout_exercises_touch_updated_at
  before update on public.workout_exercises
  for each row execute function public.touch_updated_at();


-- 3. Подходы ----------------------------------------------------------------
--
-- Одна строка на подход в конкретный день. value — сколько сделано (повторы,
-- секунды), может быть пустым, если человек просто поставил галочку.
-- Снять галочку — update, удаления нет.

create table public.workout_sets (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users (id) on delete cascade,
  exercise_id uuid        not null,
  date        date        not null,
  set_no      smallint    not null,
  value       numeric,
  done        boolean     not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint workout_sets_set_no_check check (set_no between 1 and 10),
  constraint workout_sets_value_check  check (value is null or (value >= 0 and value < 10000)),
  constraint workout_sets_exercise_fk foreign key (exercise_id, user_id)
    references public.workout_exercises (id, user_id),
  constraint workout_sets_exercise_date_set_key unique (exercise_id, date, set_no)
);

create index workout_sets_user_date_idx on public.workout_sets (user_id, date);

create trigger workout_sets_touch_updated_at
  before update on public.workout_sets
  for each row execute function public.touch_updated_at();


-- 4. RLS --------------------------------------------------------------------

alter table public.workout_days      enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.workout_sets      enable row level security;

create policy "workout_days_select_own" on public.workout_days
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "workout_days_insert_own" on public.workout_days
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "workout_days_update_own" on public.workout_days
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "workout_exercises_select_own" on public.workout_exercises
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "workout_exercises_insert_own" on public.workout_exercises
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "workout_exercises_update_own" on public.workout_exercises
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "workout_sets_select_own" on public.workout_sets
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "workout_sets_insert_own" on public.workout_sets
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "workout_sets_update_own" on public.workout_sets
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);


-- 5. Замена программы целиком ------------------------------------------------
--
-- Программа редактируется текстом, поэтому сохраняется целиком: старые дни и
-- упражнения уходят в архив (журнал подходов на них остаётся), новые
-- вставляются. Одной функцией — чтобы при ошибке не остаться без программы.
-- security invoker: работает от имени пользователя и под его RLS.
--
-- p_days: [{ "weekday": 1, "title": "Верх тела",
--            "exercises": [{ "name": "Подтягивания", "sets": 4,
--                            "target": "5–8", "note": null }] }]

create function public.replace_workout_program(p_days jsonb)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user   uuid := auth.uid();
  v_now    timestamptz := now();
  v_day    jsonb;
  v_ex     jsonb;
  v_day_id uuid;
  v_order  integer := 0;
  v_ex_order integer;
  v_count  integer := 0;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if jsonb_typeof(p_days) <> 'array' or jsonb_array_length(p_days) > 7 then
    raise exception 'invalid program' using errcode = '22023';
  end if;

  update public.workout_exercises set archived_at = v_now
    where user_id = v_user and archived_at is null;
  update public.workout_days set archived_at = v_now
    where user_id = v_user and archived_at is null;

  for v_day in select * from jsonb_array_elements(p_days) loop
    insert into public.workout_days (user_id, weekday, title, sort_order)
      values (v_user, (v_day->>'weekday')::smallint, v_day->>'title', v_order)
      returning id into v_day_id;
    v_order := v_order + 1;
    v_ex_order := 0;

    if jsonb_typeof(v_day->'exercises') = 'array' then
      if jsonb_array_length(v_day->'exercises') > 15 then
        raise exception 'too many exercises' using errcode = '22023';
      end if;
      for v_ex in select * from jsonb_array_elements(v_day->'exercises') loop
        insert into public.workout_exercises
            (user_id, day_id, name, sets, target, note, sort_order)
          values (
            v_user, v_day_id, v_ex->>'name', (v_ex->>'sets')::smallint,
            nullif(v_ex->>'target', ''), nullif(v_ex->>'note', ''), v_ex_order
          );
        v_ex_order := v_ex_order + 1;
        v_count := v_count + 1;
      end loop;
    end if;
  end loop;

  return v_count;
end;
$$;


-- 6. Привилегии -------------------------------------------------------------

revoke all on public.workout_days, public.workout_exercises, public.workout_sets from anon;

grant select, insert, update
  on public.workout_days, public.workout_exercises, public.workout_sets
  to authenticated;

revoke all on function public.replace_workout_program(jsonb) from public, anon;
grant execute on function public.replace_workout_program(jsonb) to authenticated;
