import { describe, expect, it } from 'vitest'

import { categoryTotals, lastMonths, monthEnd, monthlyFlows, monthlyNetWorth } from '@/lib/finance/history'
import type { LiveRates } from '@/lib/finance/rates'
import { priceUsd, savedRates, summarizeFinance } from '@/lib/finance/summary'
import type { FinanceAccount, FinanceAccountKind, FinanceBalance, FinanceFlow, FinanceHolding } from '@/lib/types/domain'

const U = '00000000-0000-0000-0000-000000000000'

function account(id: string, name: string, kind: FinanceAccountKind, archivedAt: string | null = null): FinanceAccount {
  return { id, userId: U, name, kind, sortOrder: 0, createdAt: `2026-01-01T00:00:0${id.length % 10}Z`, archivedAt }
}

function holding(id: string, accountId: string, asset: string, extra: Partial<FinanceHolding> = {}): FinanceHolding {
  return {
    id,
    userId: U,
    accountId,
    asset,
    label: null,
    inWork: false,
    manualPriceUsd: null,
    sortOrder: 0,
    createdAt: '2026-01-01T00:00:00Z',
    archivedAt: null,
    ...extra,
  }
}

function balance(holdingId: string, date: string, amount: number, usdValue: number | null, usdKzt: number | null = 500): FinanceBalance {
  return { id: `${holdingId}-${date}`, userId: U, holdingId, date, amount, usdValue, usdKzt, createdAt: date, updatedAt: date }
}

const live: LiveRates = { usdPer: { USD: 1, KZT: 1 / 500, ETH: 4000 }, kztPerUsd: 500, fetchedAt: '2026-12-21T00:00:00Z' }

const accounts = [
  account('kaspi', 'Kaspi', 'bank'),
  account('bybit', 'Bybit', 'exchange'),
  account('mm', 'MetaMask', 'wallet'),
  account('loan', 'Кредит', 'debt'),
  account('friend', 'Дал Ерлану', 'lent'),
]
const holdings = [
  holding('kzt', 'kaspi', 'KZT'),
  holding('usdt-earn', 'bybit', 'USDT', { label: 'Earn', inWork: true }),
  holding('usdt-spot', 'bybit', 'USDT'),
  holding('eth', 'mm', 'ETH'),
  holding('junk', 'mm', 'JUNK'),
  holding('shit', 'mm', 'SHIT', { manualPriceUsd: 0.001 }),
  holding('loan-kzt', 'loan', 'KZT'),
  holding('lent-usd', 'friend', 'USD'),
]
const balances = [
  balance('kzt', '2026-12-01', 250000, 500),
  balance('kzt', '2026-12-20', 500000, 1000),
  balance('usdt-earn', '2026-12-20', 300, 300),
  balance('usdt-spot', '2026-12-20', 200, 200),
  balance('eth', '2026-12-20', 0.5, 1800),
  balance('junk', '2026-12-20', 1000, null),
  balance('shit', '2026-12-20', 2000, 2),
  balance('loan-kzt', '2026-12-20', 100000, 200),
  balance('lent-usd', '2026-12-20', 50, 50),
]

describe('summarizeFinance', () => {
  const summary = summarizeFinance({ accounts, holdings, balances, live })

  it('итог чистыми: деньги + мне должны − я должен', () => {
    // 1000 (тенге) + 500 USDT + 2000 ETH + 2 мелочь + 50 мне должны − 200 кредит
    expect(summary.netUsd).toBeCloseTo(3352)
    expect(summary.ownUsd).toBeCloseTo(3502)
    expect(summary.debtUsd).toBeCloseTo(200)
    expect(summary.lentUsd).toBeCloseTo(50)
  })

  it('крипта, стейблы, в работе', () => {
    expect(summary.cryptoUsd).toBeCloseTo(2502)
    expect(summary.stableUsd).toBeCloseTo(500)
    expect(summary.fiatUsd).toBeCloseTo(1000)
    expect(summary.inWorkUsd).toBeCloseTo(300)
  })

  it('монеты по местам, мелочь отдельно, без курса — в списке', () => {
    expect(summary.coins.map((coin) => coin.asset)).toEqual(['ETH', 'USDT'])
    const usdt = summary.coins.find((coin) => coin.asset === 'USDT')
    expect(usdt?.amount).toBe(500)
    expect(usdt?.places).toHaveLength(2)
    expect(summary.dust?.usd).toBeCloseTo(2)
    expect(summary.unpriced).toEqual(['JUNK'])
  })

  it('курс: ручной важнее живого, сохранённый — запасной', () => {
    const book = { live, saved: savedRates(balances, holdings) }
    expect(priceUsd({ asset: 'ETH', manualPriceUsd: 3000 }, book)).toEqual({ price: 3000, source: 'manual' })
    expect(priceUsd({ asset: 'USDT', manualPriceUsd: null }, book)).toEqual({ price: 1, source: 'fixed' })
    const offline = { live: { usdPer: {}, kztPerUsd: null, fetchedAt: null }, saved: savedRates(balances, holdings) }
    expect(priceUsd({ asset: 'ETH', manualPriceUsd: null }, offline)).toEqual({ price: 3600, source: 'saved' })
    expect(priceUsd({ asset: 'JUNK', manualPriceUsd: null }, offline)).toEqual({ price: null, source: 'none' })
  })

  it('архивное место не считается', () => {
    const withArchived = summarizeFinance({
      accounts: accounts.map((item) => (item.id === 'mm' ? { ...item, archivedAt: '2026-12-21T00:00:00Z' } : item)),
      holdings,
      balances,
      live,
    })
    expect(withArchived.cryptoUsd).toBeCloseTo(500)
  })
})

describe('история по месяцам', () => {
  it('границы месяцев', () => {
    expect(monthEnd('2028-02')).toBe('2028-02-29')
    expect(monthEnd('2027-02')).toBe('2027-02-28')
    expect(monthEnd('2026-12')).toBe('2026-12-31')
    expect(lastMonths('2027-01-15', 3)).toEqual(['2026-11', '2026-12', '2027-01'])
  })

  it('берёт последний снимок до конца месяца по сохранённому курсу', () => {
    const points = monthlyNetWorth({
      accounts,
      holdings: holdings.filter((item) => item.id === 'kzt' || item.id === 'loan-kzt'),
      balances: [balance('kzt', '2026-11-10', 100000, 200), ...balances],
      today: '2026-12-21',
      months: 3,
    })
    expect(points[0]).toEqual({ month: '2026-10', usd: null, kzt: null, partial: false })
    expect(points[1]).toMatchObject({ month: '2026-11', usd: 200, kzt: 100000 })
    // декабрь: 500 000 ₸ − 100 000 ₸ кредита
    expect(points[2]).toMatchObject({ month: '2026-12', usd: 800, kzt: 400000 })
  })

  it('снимок без курса помечает месяц неполным', () => {
    const points = monthlyNetWorth({ accounts, holdings, balances, today: '2026-12-21', months: 1 })
    expect(points[0].partial).toBe(true)
  })

  it('доход и расход по месяцам и категориям', () => {
    const flow = (id: string, date: string, kind: FinanceFlow['kind'], category: string, amount: number, currency: string, usdValue: number | null): FinanceFlow => ({
      id, userId: U, date, kind, category, amount, currency, usdValue, usdKzt: 500, createdAt: date, archivedAt: null,
    })
    const flows = [
      flow('1', '2026-12-05', 'income', 'Устаз+', 500000, 'KZT', 1000),
      flow('2', '2026-12-06', 'income', 'Зарплата', 200, 'USD', 200),
      flow('3', '2026-12-07', 'expense', 'Еда', 50000, 'KZT', 100),
      flow('4', '2026-11-07', 'expense', 'Еда', 25000, 'KZT', 50),
      { ...flow('5', '2026-12-08', 'expense', 'Ошибка', 999999, 'KZT', 2000), archivedAt: '2026-12-09T00:00:00Z' },
    ]
    const months = monthlyFlows({ flows, today: '2026-12-21', months: 2 })
    expect(months[0]).toMatchObject({ month: '2026-11', expenseKzt: 25000 })
    expect(months[1]).toMatchObject({ month: '2026-12', incomeKzt: 600000, incomeUsd: 1200, expenseKzt: 50000 })
    expect(categoryTotals(flows, '2026-12').map((row) => row.category)).toEqual(['Устаз+', 'Зарплата', 'Еда'])
  })
})

describe('деньги и крипта отдельно', () => {
  it('биржи и кошельки — крипта, остальное — деньги', async () => {
    const { accountsOf } = await import('@/lib/finance/summary')
    expect(accountsOf(accounts, 'crypto').map((item) => item.id)).toEqual(['bybit', 'mm'])
    expect(accountsOf(accounts, 'money').map((item) => item.id)).toEqual(['kaspi', 'loan', 'friend'])
    const money = summarizeFinance({ accounts: accountsOf(accounts, 'money'), holdings, balances, live })
    expect(money.netUsd).toBeCloseTo(850)
    expect(money.cryptoUsd).toBe(0)
    const crypto = summarizeFinance({ accounts: accountsOf(accounts, 'crypto'), holdings, balances, live })
    expect(crypto.netUsd).toBeCloseTo(2502)
  })
})
