import { assetDecimals } from '@/lib/finance/assets'

/** Деньги по-русски: «1 250 000 ₸», «$3 352», «$0,45». */

const kztFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const usdBig = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const usdSmall = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })

const MINUS = '\u2212'

function signOf(value: number): string {
  return value < 0 ? MINUS : ''
}

export function formatKzt(value: number): string {
  return `${signOf(value)}${kztFormat.format(Math.abs(Math.round(value)))} ₸`
}

export function formatUsd(value: number): string {
  const abs = Math.abs(value)
  const text = abs >= 100 ? usdBig.format(Math.round(abs)) : usdSmall.format(abs)
  return `${signOf(value)}$${text}`
}

/** Сумма в своей валюте: тенге целыми, монеты до 6 знаков без хвостовых нулей. */
export function formatAmount(amount: number, asset: string): string {
  const format = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: assetDecimals(asset) })
  return `${format.format(amount)} ${asset}`
}

/** Значение для поля ввода: без пробелов-разделителей, с запятой. */
export function amountInputValue(amount: number | null): string {
  if (amount === null) return ''
  return String(Number(amount.toFixed(8))).replace('.', ',')
}

/** Короткая подпись месяца: «дек», «янв 27». */
export function monthLabel(month: string, withYear: boolean): string {
  const names = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']
  const [year, mon] = month.split('-')
  const name = names[Number(mon) - 1] ?? mon
  return withYear ? `${name} ${year.slice(2)}` : name
}

const compact = new Intl.NumberFormat('ru-RU', { notation: 'compact', maximumFractionDigits: 1 })

/** Подпись на графике: «1,2 млн», «450 тыс.». */
export function formatCompact(value: number): string {
  return compact.format(Math.round(value))
}
