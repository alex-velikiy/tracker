-- Разбор недели: три коротких ответа раз в неделю.
--
-- Неделя задаётся понедельником, как у шагов плана. Одна запись на неделю:
-- повторное сохранение перезаписывает ответы. Шаги на следующую неделю
-- пишутся обычными пунктами плана, здесь их не дублируем.

create table public.weekly_reviews (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users (id) on delete cascade,
  week_start  date        not null,
  went_well   text,
  got_in_way  text,
  focus       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint weekly_reviews_monday_check check (extract(isodow from week_start) = 1),
  constraint weekly_reviews_went_well_check check (went_well is null or length(went_well) <= 1000),
  constraint weekly_reviews_got_in_way_check check (got_in_way is null or length(got_in_way) <= 1000),
  constraint weekly_reviews_focus_check check (focus is null or length(focus) <= 1000),
  constraint weekly_reviews_user_week_key unique (user_id, week_start)
);

create trigger weekly_reviews_touch_updated_at
  before update on public.weekly_reviews
  for each row execute function public.touch_updated_at();

-- Как везде: select, insert, update — только свои строки, удаления нет.
alter table public.weekly_reviews enable row level security;

create policy "weekly_reviews_select_own" on public.weekly_reviews
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "weekly_reviews_insert_own" on public.weekly_reviews
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "weekly_reviews_update_own" on public.weekly_reviews
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.weekly_reviews from anon;
grant select, insert, update on public.weekly_reviews to authenticated;
