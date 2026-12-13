import { describe, expect, it } from 'vitest'

import { formatLongDate } from '@/lib/format/date'
import { formatNumber, formatSigned, formatWithUnit } from '@/lib/format/number'

/** Intl ставит неразрывные пробелы — в тестах приводим к обычным. */
const plain = (value: string) => value.replace(/ | /g, ' ')

describe('formatNumber', () => {
  it('один знак после запятой и пробел в тысячах', () => {
    expect(plain(formatNumber(73.4000001))).toBe('73,4')
    expect(plain(formatNumber(2800))).toBe('2 800')
    expect(plain(formatWithUnit(80, 'кг'))).toBe('80 кг')
  })

  it('знак у изменения', () => {
    expect(formatSigned(1.24)).toBe('+1,2')
    expect(formatSigned(-0.5)).toBe('−0,5')
    expect(formatSigned(0.01)).toBe('0')
  })
})

describe('formatLongDate', () => {
  it('год показывается, только если он не текущий', () => {
    expect(formatLongDate('2027-06-30', '2026')).toBe('30 июня 2027')
    expect(formatLongDate('2026-12-13', '2026')).toBe('13 декабря')
  })
})
