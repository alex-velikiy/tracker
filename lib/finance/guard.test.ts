import { describe, expect, it } from 'vitest'

import { looksLikeSecret } from '@/lib/finance/guard'

describe('looksLikeSecret', () => {
  it('пропускает обычные названия', () => {
    for (const text of ['Kaspi Gold', 'Наличные', 'Bybit Earn', 'Депозит Halyk 2026', 'MetaMask', 'Устаз+', 'P2P', 'Фьючерсы x5']) {
      expect(looksLikeSecret(text), text).toBe(false)
    }
  })

  it('ловит номер карты, счёта и IBAN', () => {
    expect(looksLikeSecret('Kaspi 4400 4301 2345 6789')).toBe(true)
    expect(looksLikeSecret('4400-4301-2345-6789')).toBe(true)
    expect(looksLikeSecret('KZ86125KZT5004100100')).toBe(true)
  })

  it('ловит адреса кошельков и ключи', () => {
    expect(looksLikeSecret('0x71C7656EC7ab88b098defB751B7401B5f6d8976F')).toBe(true)
    expect(looksLikeSecret('TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE')).toBe(true)
    expect(looksLikeSecret('bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh')).toBe(true)
  })

  it('ловит сид-фразу', () => {
    expect(looksLikeSecret('abandon ability able about above absent absorb abstract')).toBe(true)
  })
})
