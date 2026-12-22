-- Процент, который капает: депозит в банке, Earn или стейкинг на бирже.
--
-- Только добавляем необязательную колонку — всё уже внесённое остаётся как
-- есть. Ставка годовая, в процентах; по ней страница показывает, сколько
-- примерно набегает в месяц. null — процента нет или он неизвестен.

alter table public.finance_holdings
  add column apr numeric;

alter table public.finance_holdings
  add constraint finance_holdings_apr_check check (apr is null or (apr >= 0 and apr <= 1000));
