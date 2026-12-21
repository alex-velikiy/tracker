import type { Metadata } from 'next'
import Link from 'next/link'

import { BalancesForm, type BalanceGroup } from '@/app/finance/balances-form'
import { HideMoney } from '@/app/finance/hide-money'
import { MonthBars } from '@/app/finance/month-bars'
import { SafetyNote } from '@/app/finance/safety-note'
import { Nav } from '@/components/nav'
import { currentDate } from '@/lib/dates/day'
import { listFinanceAccounts, listFinanceBalances, listFinanceFlows, listFinanceHoldings } from '@/lib/db/finance'
import { getUserSettings } from '@/lib/db/spheres'
import { formatLongDate } from '@/lib/format/date'
import { isFiat } from '@/lib/finance/assets'
import {
  amountInputValue,
  formatAmount,
  formatCompact,
  formatKzt,
  formatUsd,
  monthLabel,
} from '@/lib/finance/format'
import { addMonths, monthlyFlows, monthlyNetWorth, monthOf } from '@/lib/finance/history'
import { fetchLiveRates } from '@/lib/finance/rates'
import { share, summarizeFinance, type HoldingView } from '@/lib/finance/summary'
import { requireUser } from '@/lib/supabase/auth'
import { ACCOUNT_KIND_LABELS } from '@/lib/validation/finance'

export const metadata: Metadata = {
  title: 'Финансы — Tracker',
}

const HISTORY_MONTHS = 12
const FLOW_MONTHS = 6

const linkClass =
  'rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ cur?: string }> }) {
  await requireUser()
  const { cur } = await searchParams
  const settings = await getUserSettings()
  const today = currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)
  const year = today.slice(0, 4)

  const flowsFrom = `${addMonths(monthOf(today), -(FLOW_MONTHS - 1))}-01`
  const [accounts, holdings, balances, flows] = await Promise.all([
    listFinanceAccounts(),
    listFinanceHoldings(),
    listFinanceBalances(),
    listFinanceFlows(flowsFrom),
  ])

  const activeAccounts = accounts.filter((account) => account.archivedAt === null)

  if (activeAccounts.length === 0) {
    return (
      <main className="mx-auto w-full max-w-2xl px-6 py-8">
        <Nav current="/finance" />
        <div className="mt-8 space-y-3">
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">Финансы</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Где и сколько лежит денег: банк, наличные, депозит, биржи и кошельки с криптой, долги. Итог в тенге и
            долларах, доля крипты, что в работе и как всё менялось по месяцам.
          </p>
          <SafetyNote />
          <Link
            href="/finance/setup"
            className="inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            Добавить первое место
          </Link>
        </div>
      </main>
    )
  }

  const assets = [...new Set(['KZT', ...holdings.filter((holding) => holding.archivedAt === null).map((holding) => holding.asset)])]
  const live = await fetchLiveRates(assets)
  const summary = summarizeFinance({ accounts, holdings, balances, live })
  const kzt = summary.kztPerUsd
  const inKzt = cur !== 'usd' && kzt !== null

  const money = (usd: number) => (kzt !== null ? `${formatKzt(usd * kzt)} · ${formatUsd(usd)}` : formatUsd(usd))

  const rowValue = (view: HoldingView): string => {
    if (view.amount === null) return 'суммы нет'
    if (view.usd === null) return view.amount === 0 ? '0' : 'нет курса — цена в настройках'
    const abs = Math.abs(view.usd)
    const parts =
      view.holding.asset === 'KZT'
        ? [formatUsd(abs)]
        : view.holding.asset === 'USD' || kzt === null
          ? [kzt !== null ? formatKzt(abs * kzt) : formatUsd(abs)]
          : [formatKzt(abs * kzt), formatUsd(abs)]
    const note = view.priceSource === 'manual' ? ' (твоя цена)' : view.priceSource === 'saved' ? ' (старый курс)' : ''
    return `≈ ${parts.join(' · ')}${note}`
  }

  const groups: BalanceGroup[] = summary.accounts.map((view) => ({
    accountId: view.account.id,
    name: view.account.name,
    kindLabel: ACCOUNT_KIND_LABELS[view.account.kind],
    totalText: view.holdings.some((row) => row.usd !== null) ? money(view.usd) : null,
    rows: view.holdings.map((row) => ({
      holdingId: row.holding.id,
      asset: row.holding.asset,
      label: row.holding.label,
      inWork: row.holding.inWork,
      amountInput: amountInputValue(row.amount),
      dateText:
        row.date === null ? 'ещё не вносил' : row.date === today ? 'сегодня' : `на ${formatLongDate(row.date, year)}`,
      valueText: rowValue(row),
    })),
  }))

  const history = monthlyNetWorth({ accounts, holdings, balances, today, months: HISTORY_MONTHS })
  const firstFilled = history.findIndex((point) => point.usd !== null)
  const shownHistory = firstFilled === -1 ? [] : history.slice(firstFilled)
  const historyBars = shownHistory.map((point, index) => {
    const value = inKzt ? point.kzt : point.usd
    return {
      label: monthLabel(point.month, index === 0 || point.month.endsWith('-01')),
      values: [value],
      caption: value === null ? undefined : formatCompact(value),
    }
  })
  const lastPoint = shownHistory.at(-1)
  const prevPoint = shownHistory.at(-2)
  const historyDelta =
    lastPoint && prevPoint
      ? inKzt
        ? lastPoint.kzt !== null && prevPoint.kzt !== null
          ? formatKzt(lastPoint.kzt - prevPoint.kzt)
          : null
        : lastPoint.usd !== null && prevPoint.usd !== null
          ? formatUsd(lastPoint.usd - prevPoint.usd)
          : null
      : null

  const flowMonths = monthlyFlows({ flows, today, months: FLOW_MONTHS })
  const thisMonth = flowMonths.at(-1)
  const hasFlows = flowMonths.some((month) => month.incomeUsd > 0 || month.expenseUsd > 0)
  const flowValue = (kztValue: number, usdValue: number) => (inKzt ? kztValue : usdValue)
  const flowText = (kztValue: number, usdValue: number) => (inKzt ? formatKzt(kztValue) : formatUsd(usdValue))

  const positive = summary.ownUsd
  const cryptoPlaces = summary.coins.length + (summary.dust ? 1 : 0)

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/finance" />

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">Финансы</h1>
        <div className="flex flex-wrap gap-2">
          <HideMoney />
          <Link href="/finance/flows" className={linkClass}>
            Доход и расход
          </Link>
          <Link href="/finance/setup" className={linkClass}>
            Настроить места
          </Link>
        </div>
      </div>

      <section className="mt-6 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
        <p className="text-sm text-slate-500 dark:text-slate-400">Всего чистыми</p>
        <p className="money mt-1 text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
          {kzt !== null ? formatKzt(summary.netUsd * kzt) : formatUsd(summary.netUsd)}
        </p>
        {kzt !== null ? (
          <p className="money text-sm tabular-nums text-slate-600 dark:text-slate-300">{formatUsd(summary.netUsd)}</p>
        ) : null}

        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Крипта</dt>
            <dd className="text-slate-900 dark:text-slate-50">
              {share(summary.cryptoUsd, positive)} %{' '}
              <span className="money text-slate-500 dark:text-slate-400">· {formatUsd(summary.cryptoUsd)}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Обычные деньги</dt>
            <dd className="text-slate-900 dark:text-slate-50">
              {share(summary.fiatUsd, positive)} %{' '}
              <span className="money text-slate-500 dark:text-slate-400">· {formatUsd(summary.fiatUsd)}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">В работе</dt>
            <dd className="text-slate-900 dark:text-slate-50">
              {share(summary.inWorkUsd, positive)} %{' '}
              <span className="money text-slate-500 dark:text-slate-400">· {formatUsd(summary.inWorkUsd)}</span>
            </dd>
          </div>
          {summary.stableUsd > 0 ? (
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Стейблы (USDT и др.)</dt>
              <dd className="money text-slate-900 dark:text-slate-50">{formatUsd(summary.stableUsd)}</dd>
            </div>
          ) : null}
          {summary.lentUsd > 0 ? (
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Мне должны</dt>
              <dd className="money text-slate-900 dark:text-slate-50">{money(summary.lentUsd)}</dd>
            </div>
          ) : null}
          {summary.debtUsd > 0 ? (
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Я должен</dt>
              <dd className="money text-red-700 dark:text-red-400">{money(summary.debtUsd)}</dd>
            </div>
          ) : null}
        </dl>

        {summary.unpriced.length > 0 ? (
          <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
            Без курса и не в итоге: {summary.unpriced.join(', ')}. Цену можно задать вручную в «Настроить места».
          </p>
        ) : null}
        {summary.empty > 0 ? (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Без суммы: {summary.empty} — впиши ниже.
          </p>
        ) : null}
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">Где сколько лежит</h2>
        <div className="mt-3">
          <BalancesForm groups={groups} />
        </div>
      </section>

      {cryptoPlaces > 0 ? (
        <section className="mt-8">
          <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Крипта по монетам · <span className="money">{formatUsd(summary.cryptoUsd)}</span>
          </h2>
          <ul className="mt-3 space-y-2">
            {[...summary.coins, ...(summary.dust ? [summary.dust] : [])].map((coin) => (
              <li key={coin.asset} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-50">
                    {coin.asset === 'мелочь' ? 'Мелочь' : coin.asset}{' '}
                    {coin.asset !== 'мелочь' ? (
                      <span className="money font-normal text-slate-500 dark:text-slate-400">
                        {formatAmount(coin.amount, coin.asset)}
                      </span>
                    ) : null}
                  </p>
                  <p className="money text-sm tabular-nums text-slate-700 dark:text-slate-200">
                    {formatUsd(coin.usd)} · {share(coin.usd, summary.cryptoUsd)} %
                  </p>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {coin.places
                    .map(
                      (place) =>
                        `${place.name}${place.label ? ` ${place.label}` : ''}${place.inWork ? ' (в работе)' : ''}: ${formatUsd(place.usd)}`,
                    )
                    .map((text, index) => (
                      <span key={index} className="money mr-2 inline-block">
                        {text}
                      </span>
                    ))}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">Как менялось по месяцам</h2>
          {kzt !== null ? (
            <div className="flex gap-1 text-xs">
              <Link
                href="/finance"
                aria-current={inKzt ? 'page' : undefined}
                className={`rounded px-2 py-1 ${inKzt ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              >
                ₸
              </Link>
              <Link
                href="/finance?cur=usd"
                aria-current={!inKzt ? 'page' : undefined}
                className={`rounded px-2 py-1 ${!inKzt ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              >
                $
              </Link>
            </div>
          ) : null}
        </div>
        {shownHistory.length < 2 ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            График появится со второго месяца: обнови суммы хотя бы раз в месяц, например в конце.
          </p>
        ) : (
          <div className="mt-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <MonthBars
              months={historyBars}
              series={[{ key: 'net', className: 'fill-sky-600 dark:fill-sky-400', label: 'Всего чистыми' }]}
              ariaLabel="Сколько денег всего по месяцам"
            />
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {historyDelta ? (
                <>
                  За месяц: <span className="money">{historyDelta.startsWith('\u2212') ? historyDelta : `+${historyDelta}`}</span>.{' '}
                </>
              ) : null}
              По последней сумме на конец месяца и курсу на день ввода.
              {shownHistory.some((point) => point.partial) ? ' В части месяцев есть суммы без курса — там столбик ниже.' : ''}
            </p>
          </div>
        )}
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">Доход и расход</h2>
          <Link href="/finance/flows" className="text-xs text-slate-500 underline-offset-2 hover:underline dark:text-slate-400">
            записать →
          </Link>
        </div>
        {!hasFlows ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            Записей пока нет. Доход и крупные траты пишутся в{' '}
            <Link href="/finance/flows" className="underline underline-offset-2">
              «Доход и расход»
            </Link>{' '}
            — здесь появятся столбики по месяцам.
          </p>
        ) : (
          <div className="mt-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            {thisMonth ? (
              <p className="money text-sm text-slate-700 dark:text-slate-200">
                {monthLabel(thisMonth.month, false)}: доход {flowText(thisMonth.incomeKzt, thisMonth.incomeUsd)}, расход{' '}
                {flowText(thisMonth.expenseKzt, thisMonth.expenseUsd)}, осталось{' '}
                {flowText(thisMonth.incomeKzt - thisMonth.expenseKzt, thisMonth.incomeUsd - thisMonth.expenseUsd)}
              </p>
            ) : null}
            <div className="mt-2">
              <MonthBars
                months={flowMonths.map((month, index) => ({
                  label: monthLabel(month.month, index === 0 || month.month.endsWith('-01')),
                  values: [
                    flowValue(month.incomeKzt, month.incomeUsd),
                    flowValue(month.expenseKzt, month.expenseUsd),
                  ],
                }))}
                series={[
                  { key: 'income', className: 'fill-emerald-600 dark:fill-emerald-400', label: 'Доход' },
                  { key: 'expense', className: 'fill-rose-500 dark:fill-rose-400', label: 'Расход' },
                ]}
                ariaLabel="Доход и расход по месяцам"
              />
            </div>
          </div>
        )}
      </section>

      <section className="mt-8 space-y-2 text-xs text-slate-500 dark:text-slate-400">
        <p>
          {kzt !== null ? <>1 $ = {formatKzt(kzt)}. </> : null}
          {summary.coins
            .filter((coin) => !isFiat(coin.asset) && coin.amount > 0 && coin.asset !== 'USDT' && coin.asset !== 'USDC')
            .slice(0, 4)
            .map((coin) => `${coin.asset} ≈ ${formatUsd(coin.usd / coin.amount)}`)
            .join(' · ')}
        </p>
        <p>
          {live.fetchedAt
            ? 'Курсы живые: open.er-api.com и CoinGecko, обновляются раз в 10 минут. Туда уходят только тикеры, без сумм.'
            : summary.kztSource === 'saved'
              ? 'Курсы сейчас недоступны — посчитано по последним сохранённым.'
              : 'Курсы сейчас недоступны.'}
        </p>
        <SafetyNote />
      </section>
    </main>
  )
}
