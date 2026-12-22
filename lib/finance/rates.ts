import { COINGECKO_IDS, FIAT, isFiat, isStablecoin } from '@/lib/finance/assets'

/**
 * Живые курсы из публичных API без ключа:
 *   * фиат — open.er-api.com (база USD, обновляется раз в сутки);
 *   * крипта — CoinGecko simple/price, незнакомый тикер ищется через /search.
 *
 * В API уходят только тикеры (USDT, ETH), никаких сумм и данных пользователя.
 * Ответы кешируются в Data Cache Next и в памяти инстанса на 10 минут. Если API недоступно,
 * страница не падает: недостающие курсы берутся из последних сохранённых
 * снимков или из ручной цены (lib/finance/value.ts).
 */

export type LiveRates = {
  /** Долларов за единицу актива. */
  usdPer: Record<string, number>
  /** Тенге за доллар; null — курс не получили. */
  kztPerUsd: number | null
  /** Когда получены, ISO; null — ничего не получили. */
  fetchedAt: string | null
}

const FIAT_URL = 'https://open.er-api.com/v6/latest/USD'
const COINGECKO = 'https://api.coingecko.com/api/v3'
const PRICE_TTL_MS = 10 * 60 * 1000
const SEARCH_TTL_MS = 7 * 24 * 60 * 60 * 1000
const TIMEOUT_MS = 5000

type Fetch = (input: string, init?: RequestInit) => Promise<Response>

/** open.er-api: { result: 'success', rates: { KZT: 520.1, EUR: 0.92 } } — единиц за доллар. */
export function parseFiatRates(json: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (!json || typeof json !== 'object') return out
  const { result, rates } = json as { result?: unknown; rates?: unknown }
  if (result !== 'success' || !rates || typeof rates !== 'object') return out
  for (const [code, perUsd] of Object.entries(rates as Record<string, unknown>)) {
    if (typeof perUsd === 'number' && Number.isFinite(perUsd) && perUsd > 0 && FIAT.has(code)) {
      out[code] = perUsd
    }
  }
  return out
}

/** CoinGecko simple/price: { ethereum: { usd: 3500 } } → { ETH: 3500 }. */
export function parseCoinPrices(json: unknown, idByAsset: Readonly<Record<string, string>>): Record<string, number> {
  const out: Record<string, number> = {}
  if (!json || typeof json !== 'object') return out
  const data = json as Record<string, { usd?: unknown } | undefined>
  for (const [asset, id] of Object.entries(idByAsset)) {
    const usd = data[id]?.usd
    if (typeof usd === 'number' && Number.isFinite(usd) && usd > 0) out[asset] = usd
  }
  return out
}

/**
 * CoinGecko /search отдаёт монеты по релевантности; тикеры неуникальны
 * (десятки «PEPE»), поэтому берём точное совпадение тикера с лучшим
 * местом по капитализации. Без капитализации — не берём: скорее всего клон.
 */
export function pickCoinId(json: unknown, asset: string): string | null {
  if (!json || typeof json !== 'object') return null
  const coins = (json as { coins?: unknown }).coins
  if (!Array.isArray(coins)) return null
  let best: { id: string; rank: number } | null = null
  for (const coin of coins) {
    if (!coin || typeof coin !== 'object') continue
    const { id, symbol, market_cap_rank: rank } = coin as { id?: unknown; symbol?: unknown; market_cap_rank?: unknown }
    if (typeof id !== 'string' || typeof symbol !== 'string' || symbol.toUpperCase() !== asset) continue
    if (typeof rank !== 'number') continue
    if (!best || rank < best.rank) best = { id, rank }
  }
  return best?.id ?? null
}

type CacheEntry<T> = { at: number; value: T }
const cache = new Map<string, CacheEntry<unknown>>()

async function getJson(fetchImpl: Fetch, url: string, ttl: number, now: number): Promise<unknown> {
  const hit = cache.get(url)
  if (hit && now - hit.at < ttl) return hit.value
  try {
    const headers: Record<string, string> = { accept: 'application/json' }
    const demoKey = process.env.COINGECKO_DEMO_API_KEY
    if (demoKey && url.startsWith(COINGECKO)) headers['x-cg-demo-api-key'] = demoKey
    // Курсы публичные, без данных пользователя, поэтому их можно класть в общий
    // кеш Next (Data Cache): он живёт между вызовами функций, в отличие от
    // памяти инстанса, и страница не ждёт внешний API при каждом открытии.
    const init: RequestInit & { next?: { revalidate: number } } = {
      headers,
      next: { revalidate: Math.round(ttl / 1000) },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }
    const response = await fetchImpl(url, init)
    if (!response.ok) return hit?.value ?? null
    const value: unknown = await response.json()
    cache.set(url, { at: now, value })
    return value
  } catch {
    // сеть, таймаут, кривой JSON — отдаём что было, иначе ничего
    return hit?.value ?? null
  }
}

/** Только для тестов: сбросить кеш между сценариями. */
export function clearRatesCache(): void {
  cache.clear()
}

export async function fetchLiveRates(
  assets: readonly string[],
  options: { fetchImpl?: Fetch; now?: number } = {},
): Promise<LiveRates> {
  const fetchImpl = options.fetchImpl ?? fetch
  const now = options.now ?? Date.now()
  const unique = [...new Set(assets)]
  const usdPer: Record<string, number> = { USD: 1 }
  let gotAnything = false

  for (const asset of unique) {
    if (isStablecoin(asset)) usdPer[asset] = 1
  }

  // Фиат и поиск незнакомых монет — параллельно: каждый запрос ждём не
  // дольше 5 секунд, и последовательно страница могла бы висеть долго.
  const crypto = unique.filter((asset) => !isFiat(asset) && !isStablecoin(asset))
  const unknown = crypto.filter((asset) => !COINGECKO_IDS[asset])
  const [fiatJson, ...searchJson] = await Promise.all([
    getJson(fetchImpl, FIAT_URL, PRICE_TTL_MS, now),
    ...unknown.map((asset) =>
      getJson(fetchImpl, `${COINGECKO}/search?query=${encodeURIComponent(asset)}`, SEARCH_TTL_MS, now),
    ),
  ])

  // фиат нужен всегда: тенге за доллар — основа всех итогов
  const fiat = parseFiatRates(fiatJson)
  for (const [code, perUsd] of Object.entries(fiat)) {
    usdPer[code] = 1 / perUsd
    gotAnything = true
  }
  const kztPerUsd = fiat.KZT ?? null

  const idByAsset: Record<string, string> = {}
  for (const asset of crypto) {
    const known = COINGECKO_IDS[asset]
    if (known) idByAsset[asset] = known
  }
  unknown.forEach((asset, index) => {
    const found = pickCoinId(searchJson[index], asset)
    if (found) idByAsset[asset] = found
  })

  const ids = [...new Set(Object.values(idByAsset))].sort()
  if (ids.length > 0) {
    const url = `${COINGECKO}/simple/price?ids=${ids.map(encodeURIComponent).join(',')}&vs_currencies=usd`
    const prices = parseCoinPrices(await getJson(fetchImpl, url, PRICE_TTL_MS, now), idByAsset)
    for (const [asset, usd] of Object.entries(prices)) {
      usdPer[asset] = usd
      gotAnything = true
    }
  }

  return { usdPer, kztPerUsd, fetchedAt: gotAnything ? new Date(now).toISOString() : null }
}
