import { describe, expect, it } from 'vitest'

import { amountField, resolveAmount } from '@/lib/mcp/amounts'
import { parseAmount } from '@/lib/validation/finance'

describe('resolveAmount', () => {
  it('новая сумма заменяет старую, ноль — тоже сумма', () => {
    expect(resolveAmount(100, { amount: 250_000 })).toEqual({ ok: true, amount: 250_000 })
    expect(resolveAmount(null, { amount: 0 })).toEqual({ ok: true, amount: 0 })
  })

  it('изменение считается от прошлой суммы без хвостов', () => {
    expect(resolveAmount(120_000, { change: -5_000 })).toEqual({ ok: true, amount: 115_000 })
    expect(resolveAmount(0.1, { change: 0.2 })).toEqual({ ok: true, amount: 0.3 })
  })

  it('не гадает, когда данных мало или выходит минус', () => {
    expect(resolveAmount(null, { change: 10 }).ok).toBe(false)
    expect(resolveAmount(100, { change: -101 }).ok).toBe(false)
    expect(resolveAmount(100, {}).ok).toBe(false)
    expect(resolveAmount(100, { amount: 1, change: 1 }).ok).toBe(false)
  })
})

describe('amountField', () => {
  it('проходит через разбор суммы сайта без потерь', () => {
    for (const amount of [0, 5, 100, 1_250_000, 0.05, 0.0000001, 1234.5]) {
      expect(parseAmount(amountField(amount))).toBe(amount)
    }
  })
})
