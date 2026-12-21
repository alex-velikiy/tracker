import { describe, expect, it } from 'vitest'

import { amountInputValue, formatAmount, formatKzt, formatUsd, monthLabel } from '@/lib/finance/format'

const nb = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ')

describe('format', () => {
  it('тенге и доллары', () => {
    expect(nb(formatKzt(1250000.4))).toBe('1 250 000 ₸')
    expect(nb(formatKzt(-5000))).toBe('\u22125 000 ₸')
    expect(nb(formatUsd(3352.4))).toBe('$3 352')
    expect(nb(formatUsd(0.456))).toBe('$0,46')
  })

  it('суммы активов', () => {
    expect(nb(formatAmount(0.123456789, 'ETH'))).toBe('0,123457 ETH')
    expect(nb(formatAmount(1500.5, 'KZT'))).toBe('1 501 KZT')
    expect(amountInputValue(0.5)).toBe('0,5')
    expect(amountInputValue(null)).toBe('')
  })

  it('месяцы', () => {
    expect(monthLabel('2026-12', false)).toBe('дек')
    expect(monthLabel('2027-01', true)).toBe('янв 27')
  })
})
