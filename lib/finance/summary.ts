import { isFiat, isStablecoin } from '@/lib/finance/assets'
import type { LiveRates } from '@/lib/finance/rates'
import type { FinanceAccount, FinanceAccountKind, FinanceBalance, FinanceHolding } from '@/lib/types/domain'

/**
 * Чистые расчёты дашборда «Финансы»: итог сейчас, крипта по монетам и
 * местам. Обращений к базе и сети нет — курсы приходят аргументом.
 */

/** Откуда взялся курс — показываем, чтобы цифре можно было верить ровно настолько. */
export type PriceSource = 'fixed' | 'manual' | 'live' | 'saved' | 'none'

/**
 * Деньги и крипта живут на разных страницах и не складываются в один итог:
 * биржи и кошельки — крипта, всё остальное — обычные деньги.
 */
export type FinanceSection = 'money' | 'crypto'

export function sectionOf(kind: FinanceAccountKind): FinanceSection {
  return kind === 'exchange' || kind === 'wallet' ? 'crypto' : 'money'
}

export function accountsOf<T extends { kind: FinanceAccountKind }>(accounts: readonly T[], section: FinanceSection): T[] {
  return accounts.filter((account) => sectionOf(account.kind) === section)
}

/**
 * «В сохранности» / «в работе»: деньги, которые не для трат. У денег это
 * депозит (место вида «Депозит» или галочка у суммы), у крипты — Earn,
 * стейкинг, P2P (галочка).
 */
export function isSaved(holding: Pick<FinanceHolding, 'inWork'>, account: Pick<FinanceAccount, 'kind'>): boolean {
  return holding.inWork || account.kind === 'deposit'
}

/** Сколько примерно набегает в месяц при годовом проценте: простая доля, без капитализации. */
export function monthlyInterest(value: number, apr: number | null): number {
  return apr === null || apr <= 0 ? 0 : (value * apr) / 100 / 12
}

export function accountSign(kind: FinanceAccountKind): 1 | -1 {
  return kind === 'debt' ? -1 : 1
}

/** Последний снимок по каждому активу. */
export function latestBalances(balances: readonly FinanceBalance[]): Map<string, FinanceBalance> {
  const latest = new Map<string, FinanceBalance>()
  for (const balance of balances) {
    const current = latest.get(balance.holdingId)
    if (!current || balance.date > current.date || (balance.date === current.date && balance.updatedAt > current.updatedAt)) {
      latest.set(balance.holdingId, balance)
    }
  }
  return latest
}

/**
 * Запасные курсы из сохранённых снимков: цена = usd_value / amount по самому
 * свежему снимку актива, тенге за доллар — по самому свежему снимку вообще.
 */
export function savedRates(balances: readonly FinanceBalance[], holdings: readonly FinanceHolding[]): {
  usdPer: Record<string, number>
  kztPerUsd: number | null
} {
  const assetById = new Map(holdings.map((holding) => [holding.id, holding.asset]))
  const sorted = [...balances].sort((a, b) => a.date.localeCompare(b.date) || a.updatedAt.localeCompare(b.updatedAt))
  const usdPer: Record<string, number> = {}
  let kztPerUsd: number | null = null
  for (const balance of sorted) {
    const asset = assetById.get(balance.holdingId)
    if (asset && balance.usdValue !== null && balance.amount > 0) usdPer[asset] = balance.usdValue / balance.amount
    if (balance.usdKzt !== null) kztPerUsd = balance.usdKzt
  }
  return { usdPer, kztPerUsd }
}

export type PriceBook = {
  live: LiveRates
  saved: { usdPer: Record<string, number>; kztPerUsd: number | null }
}

export function priceUsd(holding: Pick<FinanceHolding, 'asset' | 'manualPriceUsd'>, book: PriceBook): {
  price: number | null
  source: PriceSource
} {
  const { asset } = holding
  if (asset === 'USD' || isStablecoin(asset)) return { price: 1, source: 'fixed' }
  // ручная цена важнее живой: её ставят, когда API нашло не ту монету
  if (holding.manualPriceUsd !== null) return { price: holding.manualPriceUsd, source: 'manual' }
  const live = book.live.usdPer[asset]
  if (live !== undefined) return { price: live, source: 'live' }
  const saved = book.saved.usdPer[asset]
  if (saved !== undefined) return { price: saved, source: 'saved' }
  return { price: null, source: 'none' }
}

export function kztPerUsd(book: PriceBook): { rate: number | null; source: PriceSource } {
  if (book.live.kztPerUsd !== null) return { rate: book.live.kztPerUsd, source: 'live' }
  if (book.saved.kztPerUsd !== null) return { rate: book.saved.kztPerUsd, source: 'saved' }
  return { rate: null, source: 'none' }
}

export type HoldingView = {
  holding: FinanceHolding
  account: FinanceAccount
  amount: number | null
  date: string | null
  priceSource: PriceSource
  /** Со знаком места: долг отрицательный. null — нет суммы или курса. */
  usd: number | null
  isCrypto: boolean
  /** Депозит или «в работе». */
  saved: boolean
}

export type AccountView = {
  account: FinanceAccount
  holdings: HoldingView[]
  usd: number
}

export type CoinGroup = {
  asset: string
  amount: number
  usd: number
  places: { name: string; label: string | null; inWork: boolean; amount: number; usd: number }[]
}

export type FinanceSummary = {
  kztPerUsd: number | null
  kztSource: PriceSource
  /** Чистыми: всё моё + мне должны − я должен. */
  netUsd: number
  /** Мои деньги без долгов в обе стороны. */
  ownUsd: number
  cryptoUsd: number
  stableUsd: number
  fiatUsd: number
  /** Депозиты и «в работе» — не для трат. */
  inWorkUsd: number
  /** Свои деньги без депозитов и «в работе»: можно тратить. */
  freeUsd: number
  /** Сколько примерно капает в месяц по указанным процентам. */
  monthlyInterestUsd: number
  lentUsd: number
  debtUsd: number
  accounts: AccountView[]
  coins: CoinGroup[]
  /** Монеты дешевле порога, сложенные в «мелочь». */
  dust: CoinGroup | null
  /** Активы с суммой, но без курса — в итог не вошли. */
  unpriced: string[]
  /** Активы, у которых ещё нет ни одного снимка. */
  empty: number
}

/** Монета считается мелочью, если стоит меньше этого и меньше 1 % крипты. */
const DUST_USD = 10

export function summarizeFinance(input: {
  accounts: readonly FinanceAccount[]
  holdings: readonly FinanceHolding[]
  balances: readonly FinanceBalance[]
  live: LiveRates
}): FinanceSummary {
  const accounts = input.accounts.filter((account) => account.archivedAt === null)
  const accountById = new Map(accounts.map((account) => [account.id, account]))
  const holdings = input.holdings.filter((holding) => holding.archivedAt === null && accountById.has(holding.accountId))
  const latest = latestBalances(input.balances)
  const book: PriceBook = { live: input.live, saved: savedRates(input.balances, input.holdings) }
  const kzt = kztPerUsd(book)

  const totals = { net: 0, own: 0, crypto: 0, stable: 0, fiat: 0, inWork: 0, interest: 0, lent: 0, debt: 0 }
  const unpriced = new Set<string>()
  let empty = 0
  const coinMap = new Map<string, CoinGroup>()
  const views = new Map<string, AccountView>(
    [...accounts]
      .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt))
      .map((account) => [account.id, { account, holdings: [], usd: 0 }]),
  )

  const ordered = [...holdings].sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt))
  for (const holding of ordered) {
    const account = accountById.get(holding.accountId)
    const view = views.get(holding.accountId)
    if (!account || !view) continue
    const balance = latest.get(holding.id) ?? null
    const { price, source } = priceUsd(holding, book)
    const sign = accountSign(account.kind)
    const isCrypto = !isFiat(holding.asset)
    const amount = balance?.amount ?? null
    const usdAbs = amount !== null && price !== null ? amount * price : null

    if (amount === null) empty += 1
    else if (usdAbs === null && amount > 0) unpriced.add(holding.asset)

    view.holdings.push({
      holding,
      account,
      amount,
      date: balance?.date ?? null,
      priceSource: source,
      usd: usdAbs === null ? null : usdAbs * sign,
      isCrypto,
      saved: isSaved(holding, account),
    })

    if (usdAbs === null) continue
    view.usd += usdAbs * sign
    totals.net += usdAbs * sign

    if (account.kind === 'debt') {
      totals.debt += usdAbs
      continue
    }
    if (account.kind === 'lent') {
      totals.lent += usdAbs
      continue
    }

    totals.own += usdAbs
    if (isSaved(holding, account)) totals.inWork += usdAbs
    totals.interest += monthlyInterest(usdAbs, holding.apr)
    if (!isCrypto) {
      totals.fiat += usdAbs
      continue
    }
    totals.crypto += usdAbs
    if (isStablecoin(holding.asset)) totals.stable += usdAbs

    const group = coinMap.get(holding.asset) ?? { asset: holding.asset, amount: 0, usd: 0, places: [] }
    group.amount += amount ?? 0
    group.usd += usdAbs
    group.places.push({
      name: account.name,
      label: holding.label,
      inWork: isSaved(holding, account),
      amount: amount ?? 0,
      usd: usdAbs,
    })
    coinMap.set(holding.asset, group)
  }

  const dustLimit = Math.min(DUST_USD, totals.crypto * 0.01)
  const coins: CoinGroup[] = []
  let dust: CoinGroup | null = null
  for (const group of [...coinMap.values()].sort((a, b) => b.usd - a.usd)) {
    group.places.sort((a, b) => b.usd - a.usd)
    if (group.usd < dustLimit && !isStablecoin(group.asset) && group.asset !== 'BTC' && group.asset !== 'ETH') {
      dust ??= { asset: 'мелочь', amount: 0, usd: 0, places: [] }
      dust.usd += group.usd
      dust.places.push(
        ...group.places.map((place) => ({ ...place, name: `${group.asset} · ${place.name}` })),
      )
      continue
    }
    coins.push(group)
  }

  return {
    kztPerUsd: kzt.rate,
    kztSource: kzt.source,
    netUsd: totals.net,
    ownUsd: totals.own,
    cryptoUsd: totals.crypto,
    stableUsd: totals.stable,
    fiatUsd: totals.fiat,
    inWorkUsd: totals.inWork,
    freeUsd: totals.own - totals.inWork,
    monthlyInterestUsd: totals.interest,
    lentUsd: totals.lent,
    debtUsd: totals.debt,
    accounts: [...views.values()],
    coins,
    dust,
    unpriced: [...unpriced].sort(),
    empty,
  }
}

/** Доля от целого в процентах, без деления на ноль. */
export function share(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0
}
