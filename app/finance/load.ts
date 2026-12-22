import type { BalanceGroup, BalanceSection } from '@/app/finance/balances-form'
import { currentDate, type IsoDate } from '@/lib/dates/day'
import { listFinanceAccounts, listFinanceBalances, listFinanceHoldings } from '@/lib/db/finance'
import { getUserSettings } from '@/lib/db/spheres'
import { formatLongDate } from '@/lib/format/date'
import { amountInputValue, formatCompact, formatKzt, formatUsd, monthLabel } from '@/lib/finance/format'
import { monthlyNetWorth, type NetWorthPoint } from '@/lib/finance/history'
import { fetchLiveRates, type LiveRates } from '@/lib/finance/rates'
import {
  accountsOf,
  monthlyInterest,
  summarizeFinance,
  type AccountView,
  type FinanceSection,
  type FinanceSummary,
  type HoldingView,
} from '@/lib/finance/summary'
import type { FinanceAccount } from '@/lib/types/domain'
import { ACCOUNT_KIND_LABELS } from '@/lib/validation/finance'

/**
 * Общая загрузка для страниц «Деньги» и «Крипта»: каждая видит только свои
 * места, поэтому итоги и графики не смешиваются. Все запросы к базе идут
 * одной волной, курсы — из общего кеша.
 */

const HISTORY_MONTHS = 12

export type SectionData = {
  today: IsoDate
  accounts: FinanceAccount[]
  summary: FinanceSummary
  live: LiveRates
  sections: BalanceSection[]
  history: NetWorthPoint[]
}

const SECTION_TEXT: Record<FinanceSection, { free: string; freeHint: string; saved: string; savedHint: string; badge: string }> = {
  money: {
    free: 'Можно тратить',
    freeHint: 'Карты, наличные — свободные деньги.',
    saved: 'В сохранности',
    savedHint: 'Депозиты: не для трат, в «Можно тратить» не входят.',
    badge: 'депозит',
  },
  crypto: {
    free: 'Свободные монеты',
    freeHint: 'Спот и кошельки — можно продать или перевести.',
    saved: 'В работе',
    savedHint: 'Earn, стейкинг, P2P — процент капает.',
    badge: 'в работе',
  },
}

export async function loadSection(section: FinanceSection, currency: 'kzt' | 'usd'): Promise<SectionData> {
  const [settings, allAccounts, holdings, balances] = await Promise.all([
    getUserSettings(),
    listFinanceAccounts(),
    listFinanceHoldings(),
    listFinanceBalances(),
  ])
  const today = currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)
  const year = today.slice(0, 4)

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

  const pair = (usd: number, assetIsKzt = false, assetIsUsd = false): string => {
    const kztText = kzt !== null ? formatKzt(usd * kzt) : null
    const usdText = formatUsd(usd)
    if (assetIsKzt) return usdText
    if (assetIsUsd) return kztText ?? usdText
    if (!kztText) return usdText
    return currency === 'usd' ? `${usdText} · ${kztText}` : `${kztText} · ${usdText}`
  }

  const rowValue = (view: HoldingView): string => {
    if (view.amount === null) return 'суммы нет'
    if (view.usd === null) return view.amount === 0 ? '0' : 'нет курса — цена в настройках'
    const note = view.priceSource === 'manual' ? ' (твоя цена)' : view.priceSource === 'saved' ? ' (старый курс)' : ''
    return `≈ ${pair(Math.abs(view.usd), view.holding.asset === 'KZT', view.holding.asset === 'USD')}${note}`
  }

  const interestText = (view: HoldingView): string | null => {
    const apr = view.holding.apr
    if (apr === null) return null
    const aprText = `${String(apr).replace('.', ',')} % годовых`
    if (view.usd === null || view.usd <= 0) return aprText
    const perMonth = monthlyInterest(view.usd, apr)
    const value = section === 'money' && kzt !== null ? formatKzt(perMonth * kzt) : formatUsd(perMonth)
    return `${aprText} · ≈ ${value} в месяц`
  }

  const text = SECTION_TEXT[section]
  const groupsFor = (views: readonly AccountView[], saved: boolean): BalanceGroup[] =>
    views
      // пустое место показываем в свободной части, чтобы было видно, что туда ничего не добавлено
      .filter((view) => view.holdings.some((row) => row.saved === saved) || (!saved && view.holdings.length === 0))
      .map((view) => {
        const rows = view.holdings.filter((row) => row.saved === saved)
        const sum = rows.reduce((total, row) => total + (row.usd ?? 0), 0)
        return {
          accountId: `${view.account.id}:${saved ? 'saved' : 'free'}`,
          name: view.account.name,
          kindLabel: ACCOUNT_KIND_LABELS[view.account.kind],
          totalText: rows.some((row) => row.usd !== null) ? pair(sum) : null,
          rows: rows.map((row) => ({
            holdingId: row.holding.id,
            asset: row.holding.asset,
            label: row.holding.label,
            saved: row.saved,
            savedLabel: text.badge,
            interestText: interestText(row),
            amountInput: amountInputValue(row.amount),
            dateText:
              row.date === null ? 'ещё не вносил' : row.date === today ? 'сегодня' : `на ${formatLongDate(row.date, year)}`,
            valueText: rowValue(row),
          })),
        }
      })

  const sections: BalanceSection[] = [
    { title: text.free, hint: text.freeHint, groups: groupsFor(summary.accounts, false) },
    { title: text.saved, hint: text.savedHint, groups: groupsFor(summary.accounts, true) },
  ]

  const history = monthlyNetWorth({ accounts, holdings, balances, today, months: HISTORY_MONTHS })

  return { today, accounts, summary, live, sections, history }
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
