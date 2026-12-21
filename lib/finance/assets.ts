/**
 * Справочник валют и монет. Пользователь пишет тикер сам (KZT, USDT, ETH, PEPE),
 * здесь только то, что нужно для курса: фиат это или крипта и под каким id
 * монета известна CoinGecko. Незнакомую монету ищем по тикеру (rates.ts), а
 * если не нашлась — у актива есть ручная цена.
 */

/** Фиатные валюты, курс которых берётся у обменного API. */
export const FIAT = new Set([
  'KZT',
  'USD',
  'EUR',
  'RUB',
  'GBP',
  'CNY',
  'TRY',
  'AED',
  'KGS',
  'UZS',
  'GEL',
  'JPY',
  'CHF',
  'PLN',
])

/**
 * Стейблкоины считаем по 1 $: курс в пределах долей процента, а лишний
 * запрос к API ради них — лишняя точка отказа.
 */
export const STABLECOINS = new Set(['USDT', 'USDC', 'DAI', 'FDUSD', 'TUSD', 'USDE', 'PYUSD', 'USDD'])

/** Частые монеты: тикер → id в CoinGecko. Тикеры неуникальны, поэтому крупные прибиты руками. */
export const COINGECKO_IDS: Readonly<Record<string, string>> = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  BNB: 'binancecoin',
  SOL: 'solana',
  TON: 'the-open-network',
  TRX: 'tron',
  XRP: 'ripple',
  DOGE: 'dogecoin',
  ADA: 'cardano',
  LTC: 'litecoin',
  DOT: 'polkadot',
  AVAX: 'avalanche-2',
  MATIC: 'matic-network',
  POL: 'polygon-ecosystem-token',
  LINK: 'chainlink',
  ARB: 'arbitrum',
  OP: 'optimism',
  NOT: 'notcoin',
  SHIB: 'shiba-inu',
  PEPE: 'pepe',
  ATOM: 'cosmos',
  NEAR: 'near',
  APT: 'aptos',
  SUI: 'sui',
  WLD: 'worldcoin-wld',
  BCH: 'bitcoin-cash',
  ETC: 'ethereum-classic',
  XLM: 'stellar',
  UNI: 'uniswap',
  DOGS: 'dogs-2',
  HMSTR: 'hamster-kombat',
}

export function isFiat(asset: string): boolean {
  return FIAT.has(asset)
}

export function isStablecoin(asset: string): boolean {
  return STABLECOINS.has(asset)
}

/** Нормализация ввода: «usdt », «Eth» → USDT, ETH. */
export function normalizeAsset(raw: string): string {
  return raw.trim().toUpperCase()
}

/** Сколько знаков показывать: тенге целыми, монеты — с хвостом. */
export function assetDecimals(asset: string): number {
  if (asset === 'KZT' || asset === 'RUB' || asset === 'UZS' || asset === 'KGS' || asset === 'JPY') return 0
  if (isFiat(asset) || isStablecoin(asset)) return 2
  return 6
}
