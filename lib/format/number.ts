/**
 * Числа показателей по-русски: пробел между тысячами, запятая в дробях,
 * не больше одного знака после запятой — вес 73,4, а не 73,4000001.
 */
const formatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 })

export function formatNumber(value: number): string {
  // Intl ставит неразрывные пробелы; обычный пробел переносится хуже, но
  // неразрывный в узких карточках — то, что нужно.
  return formatter.format(Object.is(Math.round(value * 10) / 10, -0) ? 0 : value)
}

export function formatWithUnit(value: number, unit: string): string {
  return unit ? `${formatNumber(value)} ${unit}` : formatNumber(value)
}

/** Со знаком: «+1,2», «−0,5», «0». */
export function formatSigned(value: number): string {
  const rounded = Math.round(value * 10) / 10
  if (rounded === 0) return '0'
  return rounded > 0 ? `+${formatNumber(rounded)}` : `−${formatNumber(-rounded)}`
}
