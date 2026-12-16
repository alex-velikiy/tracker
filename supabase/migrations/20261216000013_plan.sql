-- План: цели, шаги недели и задачи на день.
--
-- Привычки отвечают на вопрос «что я делаю каждый день», показатели — «где я
-- сейчас». Плана не хватало: к чему я иду и что конкретно сделать на этой
-- неделе и сегодня. Цель может опираться на показатель (вес 80 кг к июню) —
-- тогда прогресс берётся из его замеров, а не вводится второй раз.
--
-- XP за план не начисляется: задачи разовые и их легко нарезать сколько
-- угодно, а журнал entries остаётся только за привычками (CLAUDE.md, раздел 7).


-- 1. Цели -------------------------------------------------------------------

create table public.goals (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users (id) on delete cascade,
  title       text        not null,
  -- зачем эта цель: одна-две строки, которые возвращают мотивацию
  why         text,
  -- необязательная опора на показатель: прогресс цели = прогресс показателя
  metric_id   uuid,
  target_date date,
  sort_order  integer     not null default 0,
  -- день, когда цель достигнута; null — в работе
  done_on     date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  archived_at timestamptz,

  constraint goals_title_check check (length(btrim(title)) between 1 and 120),
  constraint goals_why_check   check (why is null or length(why) <= 500),
  constraint goals_metric_fk foreign key (metric_id, user_id)
    references public.metrics (id, user_id),
  constraint goals_id_user_id_key unique (id, user_id)
);

create trigger goals_touch_updated_at
  before update on public.goals
  for each row execute function public.touch_updated_at();


-- 2. Пункты плана -----------------------------------------------------------
--
-- scope = 'day'  — задача на конкретный день, date — этот день;
-- scope = 'week' — шаг недели, date — понедельник этой недели.
-- Невыполненное не сгорает и не штрафуется: на экране оно переезжает на
-- сегодня (или на текущую неделю), пока его не сделают или не уберут.

create table public.plan_items (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users (id) on delete cascade,
  goal_id     uuid,
  title       text        not null,
  scope       text        not null,
  date        date        not null,
  done_on     date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  archived_at timestamptz,

  constraint plan_items_title_check check (length(btrim(title)) between 1 and 200),
  constraint plan_items_scope_check check (scope in ('day', 'week')),
  -- шаг недели всегда привязан к понедельнику, иначе неделя считается криво
  constraint plan_items_week_monday_check check (
    scope <> 'week' or extract(isodow from date) = 1
  ),
  constraint plan_items_goal_fk foreign key (goal_id, user_id)
    references public.goals (id, user_id)
);

create index plan_items_user_date_idx
  on public.plan_items (user_id, date)
  where archived_at is null;

create trigger plan_items_touch_updated_at
  before update on public.plan_items
  for each row execute function public.touch_updated_at();


-- 3. RLS --------------------------------------------------------------------
--
-- Как везде: select, insert, update — только свои строки. Delete-политик нет:
-- цели и пункты плана архивируются.

alter table public.goals      enable row level security;
alter table public.plan_items enable row level security;

create policy "goals_select_own" on public.goals
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "goals_insert_own" on public.goals
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "goals_update_own" on public.goals
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "plan_items_select_own" on public.plan_items
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "plan_items_insert_own" on public.plan_items
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "plan_items_update_own" on public.plan_items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);


-- 4. Привилегии -------------------------------------------------------------

revoke all on public.goals, public.plan_items from anon;

grant select, insert, update
  on public.goals, public.plan_items
  to authenticated;
