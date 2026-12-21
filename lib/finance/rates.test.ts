import { beforeEach, describe, expect, it } from 'vitest'

import { clearRatesCache, fetchLiveRates, parseCoinPrices, parseFiatRates, pickCoinId } from '@/lib/finance/rates'

function jsonResponse(body: unknown, ok = true): Response {
  return { ok, json: async () => body } as Response
}

describe('разбор ответов', () => {
  it('фиат: только успешный ответ и известные валюты', () => {
    expect(parseFiatRates({ result: 'success', rates: { KZT: 520, EUR: 0.9, XXX: 5, RUB: -1 } })).toEqual({
      KZT: 520,
      EUR: 0.9,
    })
    expect(parseFiatRates({ result: 'error' })).toEqual({})
    expect(parseFiatRates(null)).toEqual({})
  })

  it('цены монет по id', () => {
    expect(parseCoinPrices({ ethereum: { usd: 3500 }, pepe: {} }, { ETH: 'ethereum', PEPE: 'pepe' })).toEqual({ ETH: 3500 })
  })

  it('поиск: точный тикер с лучшей капитализацией, клоны без ранга мимо', () => {
    const json = {
      coins: [
        { id: 'pepe-clone', symbol: 'PEPE', market_cap_rank: null },
        { id: 'pepe', symbol: 'PEPE', market_cap_rank: 30 },
        { id: 'pepe-2', symbol: 'PEPE', market_cap_rank: 900 },
        { id: 'pepecoin', symbol: 'PEPECOIN', market_cap_rank: 5 },
      ],
    }
    expect(pickCoinId(json, 'PEPE')).toBe('pepe')
    expect(pickCoinId({ coins: [{ id: 'x', symbol: 'ABC', market_cap_rank: null }] }, 'ABC')).toBeNull()
  })
})

describe('fetchLiveRates', () => {
  beforeEach(() => clearRatesCache())

  it('собирает фиат, стейблы и монеты', async () => {
    const calls: string[] = []
    const fetchImpl = async (url: string) => {
      calls.push(url)
      if (url.includes('er-api')) return jsonResponse({ result: 'success', rates: { KZT: 500, EUR: 0.8 } })
      if (url.includes('/search')) return jsonResponse({ coins: [{ id: 'foo-token', symbol: 'FOO', market_cap_rank: 100 }] })
      if (url.includes('simple/price')) return jsonResponse({ ethereum: { usd: 4000 }, 'foo-token': { usd: 0.5 } })
      return jsonResponse({}, false)
    }
    const rates = await fetchLiveRates(['KZT', 'USDT', 'ETH', 'FOO', 'EUR'], { fetchImpl, now: 1000 })
    expect(rates.kztPerUsd).toBe(500)
    expect(rates.usdPer.KZT).toBeCloseTo(0.002)
    expect(rates.usdPer.EUR).toBeCloseTo(1.25)
    expect(rates.usdPer.USDT).toBe(1)
    expect(rates.usdPer.ETH).toBe(4000)
    expect(rates.usdPer.FOO).toBe(0.5)
    expect(rates.fetchedAt).not.toBeNull()

    // второй вызов в пределах 10 минут — из кеша
    await fetchLiveRates(['KZT', 'USDT', 'ETH', 'FOO', 'EUR'], { fetchImpl, now: 2000 })
    expect(calls).toHaveLength(3)
  })

  it('сеть упала — не бросает, отдаёт что есть', async () => {
    const fetchImpl = async () => {
      throw new Error('offline')
    }
    const rates = await fetchLiveRates(['KZT', 'USDT', 'ETH'], { fetchImpl, now: 1000 })
    expect(rates.kztPerUsd).toBeNull()
    expect(rates.usdPer.USDT).toBe(1)
    expect(rates.usdPer.ETH).toBeUndefined()
    expect(rates.fetchedAt).toBeNull()
  })
})
