-- Обзор: показатели (вес, калории, подписчики...) и книги.
--
-- Трекер считает XP за действия. Обзор показывает результаты, которые от одних
-- действий не зависят: вес, доход, прочитанные страницы. XP за них не
-- начисляется вовсе (CLAUDE.md, раздел 7) — это отдельные таблицы, журнал
-- entries они не трогают.
--
-- Как и всё остальное, показатели заводит сам пользователь: в коде нет ни
-- «веса», ни «калорий» (CLAUDE.md, раздел 1).


-- 1. Показатели -------------------------------------------------------------
--
-- Цель задаётся парой target_value + target_date:
--   * есть и значение, и срок — цель-траектория. План идёт прямой линией от
--     стартового значения к целевому (например, вес 73 → 80 к 30 июня);
--   * есть значение без срока — дневная норма (например, 2800 ккал в день);
--   * нет значения — просто наблюдение, без цели.
-- higher_is_better нужен норме: у калорий хорошо «не меньше», у сахара — «не
-- больше». Для траектории направление видно из старта и цели.

create table public.metrics (
  id               uuid        primary key default gen_random_uuid(),
  user_id          uuid        not null references auth.users (id) on delete cascade,
  name             text        not null,
  unit             text        not null default '',
  color            text        not null,
  sort_order       integer     not null default 0,
  start_value      numeric,
  start_date       date,
  target_value     numeric,
  target_date      date,
  higher_is_better boolean     not null default true,
  -- показывать ли в форме быстрого ввода на обзоре
  quick_entry      boolean     not null default true,
  created_at       timestamptz not null default now(),
  archived_at      timestamptz,

  constraint metrics_name_check  check (length(btrim(name)) between 1 and 60),
  constraint metrics_unit_check  check (length(unit) <= 12),
  constraint metrics_color_check check (color ~ '^#[0-9a-fA-F]{6}$'),
  -- срок без целевого значения не имеет смысла
  constraint metrics_target_check check (target_date is null or target_value is not null),
  constraint metrics_dates_check  check (
    start_date is null or target_date is null or start_date < target_date
  ),
  constraint metrics_id_user_id_key unique (id, user_id)
);

-- Одно значение на показатель в день. Повторный ввод за тот же день заменяет
-- значение: это не журнал XP, а замер, и опечатку в весе надо уметь исправить.
create table public.metric_values (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null references auth.users (id) on delete cascade,
  metric_id  uuid        not null,
  date       date        not null,
  value      numeric     not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint metric_values_metric_fk foreign key (metric_id, user_id)
    references public.metrics (id, user_id),
  constraint metric_values_value_check check (abs(value) < 1000000000),
  constraint metric_values_metric_date_key unique (metric_id, date)
);

create index metric_values_user_date_idx on public.metric_values (user_id, date);

create trigger metric_values_touch_updated_at
  before update on public.metric_values
  for each row execute function public.touch_updated_at();


-- 2. Книги ------------------------------------------------------------------

create table public.books (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        not null references auth.users (id) on delete cascade,
  title        text        not null,
  author       text,
  total_pages  integer,
  current_page integer     not null default 0,
  -- planned — хочу прочитать, reading — читаю, done — прочитал, dropped — бросил
  status       text        not null default 'planned',
  started_on   date,
  finished_on  date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint books_title_check  check (length(btrim(title)) between 1 and 200),
  constraint books_author_check check (author is null or length(author) <= 120),
  constraint books_status_check check (status in ('planned', 'reading', 'done', 'dropped')),
  constraint books_pages_check  check (total_pages is null or total_pages between 1 and 100000),
  constraint books_current_page_check check (current_page between 0 and 100000)
);

create trigger books_touch_updated_at
  before update on public.books
  for each row execute function public.touch_updated_at();


-- 3. RLS --------------------------------------------------------------------
--
-- Как и у сфер: select, insert, update — только свои строки. Delete-политик
-- нет: показатели архивируются, книга уходит в статус «бросил».

alter table public.metrics       enable row level security;
alter table public.metric_values enable row level security;
alter table public.books         enable row level security;

create policy "metrics_select_own" on public.metrics
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "metrics_insert_own" on public.metrics
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "metrics_update_own" on public.metrics
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "metric_values_select_own" on public.metric_values
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "metric_values_insert_own" on public.metric_values
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- update нужен upsert-у: повторный ввод за день заменяет значение
create policy "metric_values_update_own" on public.metric_values
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "books_select_own" on public.books
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "books_insert_own" on public.books
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "books_update_own" on public.books
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);


-- 4. Привилегии -------------------------------------------------------------

revoke all on public.metrics, public.metric_values, public.books from anon;

grant select, insert, update
  on public.metrics, public.metric_values, public.books
  to authenticated;
