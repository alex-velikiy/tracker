import type { IsoDate } from '@/lib/dates/day'
import { accountSign } from '@/lib/finance/summary'
import type { FinanceAccount, FinanceBalance, FinanceHolding } from '@/lib/types/domain'

/**
 * История по месяцам. Считается по суммам и курсам, сохранённым в момент
 * ввода, а не по сегодняшним: так прошлый месяц не «худеет» оттого, что
 * эфир подешевел сегодня, и не нужны исторические курсы.
 */

/** 'YYYY-MM' */
export type Month = string

export function monthOf(date: IsoDate): Month {
  return date.slice(0, 7)
}

/** Последний день месяца как дата. Арифметика строк, без Date и таймзон. */
export function monthEnd(month: Month): IsoDate {
  const [year, mon] = month.split('-').map(Number)
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mon - 1]
  return `${month}-${String(days).padStart(2, '0')}`
}

export function addMonths(month: Month, delta: number): Month {
  const [year, mon] = month.split('-').map(Number)
  const index = year * 12 + (mon - 1) + delta
  const y = Math.floor(index / 12)
  const m = index - y * 12 + 1
  return `${y}-${String(m).padStart(2, '0')}`
}

/** Последние `count` месяцев по `today` включительно, от старых к новым. */
export function lastMonths(today: IsoDate, count: number): Month[] {
  const current = monthOf(today)
  return Array.from({ length: count }, (_, index) => addMonths(current, index - count + 1))
}

/** Тенге по сохранённому снимку: тенге берём как есть, остальное через курс дня. */
function kztOf(asset: string, amount: number, usdValue: number | null, usdKzt: number | null): number | null {
  if (asset === 'KZT') return amount
  if (usdValue === null || usdKzt === null) return null
  return usdValue * usdKzt
}

export type NetWorthPoint = {
  month: Month
  usd: number | null
  kzt: number | null
  /** Часть активов без курса на тот момент — точка занижена. */
  partial: boolean
}

export function monthlyNetWorth(input: {
  accounts: readonly FinanceAccount[]
  holdings: readonly FinanceHolding[]
  balances: readonly FinanceBalance[]
  today: IsoDate
  months: number
}): NetWorthPoint[] {
  const accountById = new Map(input.accounts.map((account) => [account.id, account]))
  const byHolding = new Map<string, FinanceBalance[]>()
  for (const balance of input.balances) {
    const list = byHolding.get(balance.holdingId) ?? []
    list.push(balance)
    byHolding.set(balance.holdingId, list)
  }
  for (const list of byHolding.values()) list.sort((a, b) => a.date.localeCompare(b.date))

  return lastMonths(input.today, input.months).map((month) => {
    const end = monthEnd(month) < input.today ? monthEnd(month) : input.today
    let usd = 0
    let kzt = 0
    let any = false
    let partial = false
    let kztKnown = true

    for (const holding of input.holdings) {
      const account = accountById.get(holding.accountId)
      if (!account) continue
      // убранное в архив до конца месяца в этот месяц уже не входит
      const archived = [holding.archivedAt, account.archivedAt]
        .filter((value): value is string => value !== null)
        .some((value) => value.slice(0, 10) <= end)
      if (archived) continue

      const list = byHolding.get(holding.id)
      if (!list) continue
      let balance: FinanceBalance | null = null
      for (const item of list) {
        if (item.date > end) break
        balance = item
      }
      if (!balance) continue
      any = true
      if (balance.usdValue === null) {
        if (balance.amount > 0) partial = true
        continue
      }
      const sign = accountSign(account.kind)
      usd += balance.usdValue * sign
      const inKzt = kztOf(holding.asset, balance.amount, balance.usdValue, balance.usdKzt)
      if (inKzt === null) kztKnown = false
      else kzt += inKzt * sign
    }

    return { month, usd: any ? usd : null, kzt: any && kztKnown ? kzt : null, partial }
  })
}
