import type { BalanceGroup } from '@/app/finance/balances-form'
import { currentDate, type IsoDate } from '@/lib/dates/day'
import { listFinanceAccounts, listFinanceBalances, listFinanceHoldings } from '@/lib/db/finance'
import { getUserSettings } from '@/lib/db/spheres'
import { formatLongDate } from '@/lib/format/date'
import { amountInputValue, formatCompact, formatKzt, formatUsd, monthLabel } from '@/lib/finance/format'
import { monthlyNetWorth, type NetWorthPoint } from '@/lib/finance/history'
import { fetchLiveRates, type LiveRates } from '@/lib/finance/rates'
import { accountsOf, summarizeFinance, type FinanceSection, type FinanceSummary, type HoldingView } from '@/lib/finance/summary'
import type { FinanceAccount } from '@/lib/types/domain'
import { ACCOUNT_KIND_LABELS } from '@/lib/validation/finance'

/**
 * Общая загрузка для страниц «Деньги» и «Крипта»: каждая видит только свои
 * места, поэтому итоги и графики не смешиваются.
 */

const HISTORY_MONTHS = 12

export type SectionData = {
  today: IsoDate
  accounts: FinanceAccount[]
  summary: FinanceSummary
  live: LiveRates
  groups: BalanceGroup[]
  history: NetWorthPoint[]
}

export async function loadSection(section: FinanceSection, currency: 'kzt' | 'usd'): Promise<SectionData> {
  const settings = await getUserSettings()
  const today = currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)
  const year = today.slice(0, 4)

  const [allAccounts, holdings, balances] = await Promise.all([
    listFinanceAccounts(),
    listFinanceHoldings(),
    listFinanceBalances(),
  ])
  const accounts = accountsOf(allAccounts, section)
  const activeIds = new Set(accounts.filter((account) => account.archivedAt === null).map((account) => account.id))

  const assets = [
    ...new Set([
      'KZT',
      ...holdings.filter((holding) => holding.archivedAt === null && activeIds.has(holding.accountId)).map((holding) => holding.asset),
    ]),
  ]
  const live = await fetchLiveRates(assets)
  // запасные курсы берём из всех снимков: тенге за доллар общий для обоих разделов
  const summary = summarizeFinance({ accounts, holdings, balances, live })
  const kzt = summary.kztPerUsd

  const rowValue = (view: HoldingView): string => {
    if (view.amount === null) return 'суммы нет'
    if (view.usd === null) return view.amount === 0 ? '0' : 'нет курса — цена в настройках'
    const abs = Math.abs(view.usd)
    const kztText = kzt !== null ? formatKzt(abs * kzt) : null
    const usdText = formatUsd(abs)
    let parts: string[]
    if (view.holding.asset === 'KZT') parts = [usdText]
    else if (view.holding.asset === 'USD') parts = kztText ? [kztText] : []
    else if (currency === 'usd') parts = kztText ? [usdText, kztText] : [usdText]
    else parts = kztText ? [kztText, usdText] : [usdText]
    const note = view.priceSource === 'manual' ? ' (твоя цена)' : view.priceSource === 'saved' ? ' (старый курс)' : ''
    return parts.length > 0 ? `≈ ${parts.join(' · ')}${note}` : ''
  }

  const total = (usd: number) => {
    if (kzt === null) return formatUsd(usd)
    return currency === 'usd' ? `${formatUsd(usd)} · ${formatKzt(usd * kzt)}` : `${formatKzt(usd * kzt)} · ${formatUsd(usd)}`
  }

  const groups: BalanceGroup[] = summary.accounts.map((view) => ({
    accountId: view.account.id,
    name: view.account.name,
    kindLabel: ACCOUNT_KIND_LABELS[view.account.kind],
    totalText: view.holdings.some((row) => row.usd !== null) ? total(view.usd) : null,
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

  return { today, accounts, summary, live, groups, history }
}

/** Столбики истории в нужной валюте, начиная с первого месяца с данными. */
export function historyBars(history: readonly NetWorthPoint[], currency: 'kzt' | 'usd') {
  const first = history.findIndex((point) => point.usd !== null)
  const shown = first === -1 ? [] : history.slice(first)
  const pick = (point: NetWorthPoint) => (currency === 'kzt' ? point.kzt : point.usd)
  const bars = shown.map((point, index) => {
    const value = pick(point)
    return {
      label: monthLabel(point.month, index === 0 || point.month.endsWith('-01')),
      values: [value],
      caption: value === null ? undefined : formatCompact(value),
    }
  })
  const last = shown.at(-1)
  const prev = shown.at(-2)
  let delta: string | null = null
  if (last && prev) {
    const a = pick(last)
    const b = pick(prev)
    if (a !== null && b !== null) {
      const diff = a - b
      const text = currency === 'kzt' ? formatKzt(diff) : formatUsd(diff)
      delta = diff >= 0 ? `+${text}` : text
    }
  }
  return { bars, delta, partial: shown.some((point) => point.partial), count: shown.length }
}
