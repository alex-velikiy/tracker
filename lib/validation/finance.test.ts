import { describe, expect, it } from 'vitest'

import { accountInputSchema, flowInputSchema, holdingInputSchema, parseAmount } from '@/lib/validation/finance'

describe('finance validation', () => {
  it('суммы по-русски', () => {
    expect(parseAmount('1 250 000')).toBe(1250000)
    expect(parseAmount('0,05')).toBe(0.05)
    expect(parseAmount('1\u00a0000,5')).toBe(1000.5)
    expect(parseAmount('')).toBeUndefined()
    expect(parseAmount('12abc')).toBe('invalid')
    expect(parseAmount('-5')).toBe('invalid')
  })

  it('название места не принимает номер карты', () => {
    expect(accountInputSchema.safeParse({ name: 'Kaspi Gold', kind: 'bank' }).success).toBe(true)
    const bad = accountInputSchema.safeParse({ name: 'Kaspi 4400430123456789', kind: 'bank' })
    expect(bad.success).toBe(false)
  })

  it('актив: тикер в верхний регистр, ручная цена с запятой', () => {
    const parsed = holdingInputSchema.parse({
      accountId: '11111111-1111-4111-8111-111111111111',
      asset: ' usdt ',
      label: '',
      inWork: 'on',
      manualPriceUsd: '0,0004',
    })
    expect(parsed).toMatchObject({ asset: 'USDT', label: undefined, inWork: true, manualPriceUsd: 0.0004 })
    expect(
      holdingInputSchema.safeParse({ accountId: '11111111-1111-4111-8111-111111111111', asset: 'эфир', inWork: null })
        .success,
    ).toBe(false)
  })

  it('доход/расход', () => {
    expect(
      flowInputSchema.safeParse({ date: '2026-12-21', kind: 'income', category: 'Устаз+', amount: '99 900', currency: 'kzt' })
        .success,
    ).toBe(true)
    expect(
      flowInputSchema.safeParse({ date: '2026-12-21', kind: 'income', category: 'Устаз+', amount: '0', currency: 'KZT' })
        .success,
    ).toBe(false)
  })
})
