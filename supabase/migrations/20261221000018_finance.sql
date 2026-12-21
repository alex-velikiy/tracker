-- Финансы: где и сколько лежит денег, включая крипту, и доход/расход по месяцам.
--
-- Храним только названия мест и суммы. Номеров карт и счетов, адресов
-- кошельков, сид-фраз, ключей и паролей здесь быть не должно: полей под них
-- нет, а текстовые поля коротки и не принимают длинные ряды цифр — на случай,
-- если номер карты вставят в название по привычке.
--
-- XP за деньги не начисляется (CLAUDE.md, раздел 7): это замер, как вес.
-- Удаления нет — архив, как везде.


-- 1. Места: банк, наличные, депозит, биржа, кошелёк, долги -----------------
--
-- kind задаёт знак: debt («я должен») вычитается из итога, lent («мне
-- должны») прибавляется, но показывается отдельно.

create table public.finance_accounts (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users (id) on delete cascade,
  name        text        not null,
  kind        text        not null default 'bank',
  sort_order  integer     not null default 0,
  created_at  timestamptz not null default now(),
  archived_at timestamptz,

  constraint finance_accounts_name_check check (length(btrim(name)) between 1 and 40),
  constraint finance_accounts_name_digits_check check (regexp_replace(name, '[\s.-]', '', 'g') !~ '\d{12}'),
  constraint finance_accounts_kind_check check (
    kind in ('bank', 'cash', 'deposit', 'exchange', 'wallet', 'lent', 'debt', 'other')
  ),
  constraint finance_accounts_id_user_id_key unique (id, user_id)
);


-- 2. Что лежит в месте: валюта или монета ----------------------------------
--
-- Одно место может держать несколько активов: на бирже USDT и ETH, в Kaspi
-- тенге. label — короткая пометка вроде «Earn» или «фьючерсы», in_work —
-- деньги в работе (стейкинг, P2P, депозит), а не свободные.
-- manual_price_usd — ручная цена для мелких монет, курс которых не найти.

create table public.finance_holdings (
  id               uuid        primary key default gen_random_uuid(),
  user_id          uuid        not null references auth.users (id) on delete cascade,
  account_id       uuid        not null,
  asset            text        not null,
  label            text,
  in_work          boolean     not null default false,
  manual_price_usd numeric,
  sort_order       integer     not null default 0,
  created_at       timestamptz not null default now(),
  archived_at      timestamptz,

  constraint finance_holdings_account_fk foreign key (account_id, user_id)
    references public.finance_accounts (id, user_id),
  constraint finance_holdings_asset_check check (asset ~ '^[A-Z0-9]{2,10}$'),
  constraint finance_holdings_label_check check (label is null or length(btrim(label)) between 1 and 40),
  constraint finance_holdings_label_digits_check check (
    label is null or regexp_replace(label, '[\s.-]', '', 'g') !~ '\d{12}'
  ),
  constraint finance_holdings_price_check check (
    manual_price_usd is null or (manual_price_usd > 0 and manual_price_usd < 10000000)
  ),
  constraint finance_holdings_id_user_id_key unique (id, user_id)
);


-- 3. Снимки баланса по датам ------------------------------------------------
--
-- Одна запись на актив в день, повторный ввод за день перезаписывает.
-- usd_value и usd_kzt фиксируются в момент ввода по тогдашнему курсу:
-- история по месяцам не зависит от сегодняшней цены эфира и не требует
-- исторических курсов. null — курса не было.

create table public.finance_balances (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null references auth.users (id) on delete cascade,
  holding_id uuid        not null,
  date       date        not null,
  amount     numeric     not null,
  usd_value  numeric,
  usd_kzt    numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint finance_balances_holding_fk foreign key (holding_id, user_id)
    references public.finance_holdings (id, user_id),
  constraint finance_balances_amount_check check (amount >= 0 and amount < 1000000000000000),
  constraint finance_balances_usd_check check (usd_value is null or (usd_value >= 0 and usd_value < 1000000000000)),
  constraint finance_balances_rate_check check (usd_kzt is null or (usd_kzt > 0 and usd_kzt < 100000)),
  constraint finance_balances_holding_date_key unique (holding_id, date)
);

create index finance_balances_user_date_idx on public.finance_balances (user_id, date);

create trigger finance_balances_touch_updated_at
  before update on public.finance_balances
  for each row execute function public.touch_updated_at();


-- 4. Доход и расход ---------------------------------------------------------
--
-- Отдельные записи с категорией, по месяцам складываются в коде. Ошибочную
-- запись убирают в архив.

create table public.finance_flows (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users (id) on delete cascade,
  date        date        not null,
  kind        text        not null,
  category    text        not null,
  amount      numeric     not null,
  currency    text        not null,
  usd_value   numeric,
  usd_kzt     numeric,
  created_at  timestamptz not null default now(),
  archived_at timestamptz,

  constraint finance_flows_kind_check check (kind in ('income', 'expense')),
  constraint finance_flows_category_check check (length(btrim(category)) between 1 and 40),
  constraint finance_flows_category_digits_check check (regexp_replace(category, '[\s.-]', '', 'g') !~ '\d{12}'),
  constraint finance_flows_amount_check check (amount > 0 and amount < 1000000000000000),
  constraint finance_flows_currency_check check (currency ~ '^[A-Z0-9]{2,10}$'),
  constraint finance_flows_usd_check check (usd_value is null or (usd_value >= 0 and usd_value < 1000000000000)),
  constraint finance_flows_rate_check check (usd_kzt is null or (usd_kzt > 0 and usd_kzt < 100000))
);

create index finance_flows_user_date_idx on public.finance_flows (user_id, date);


-- 5. RLS --------------------------------------------------------------------
--
-- select, insert, update — только свои строки. Delete-политик нет, анонимам
-- ничего.

alter table public.finance_accounts enable row level security;
alter table public.finance_holdings enable row level security;
alter table public.finance_balances enable row level security;
alter table public.finance_flows    enable row level security;

create policy "finance_accounts_select_own" on public.finance_accounts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "finance_accounts_insert_own" on public.finance_accounts
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "finance_accounts_update_own" on public.finance_accounts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "finance_holdings_select_own" on public.finance_holdings
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "finance_holdings_insert_own" on public.finance_holdings
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "finance_holdings_update_own" on public.finance_holdings
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "finance_balances_select_own" on public.finance_balances
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "finance_balances_insert_own" on public.finance_balances
  for insert to authenticated with check ((select auth.uid()) = user_id);
-- update нужен upsert-у: повторный ввод за день заменяет сумму
create policy "finance_balances_update_own" on public.finance_balances
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "finance_flows_select_own" on public.finance_flows
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "finance_flows_insert_own" on public.finance_flows
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "finance_flows_update_own" on public.finance_flows
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.finance_accounts from anon;
revoke all on public.finance_holdings from anon;
revoke all on public.finance_balances from anon;
revoke all on public.finance_flows    from anon;

grant select, insert, update on public.finance_accounts to authenticated;
grant select, insert, update on public.finance_holdings to authenticated;
grant select, insert, update on public.finance_balances to authenticated;
grant select, insert, update on public.finance_flows    to authenticated;
