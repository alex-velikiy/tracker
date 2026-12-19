import { describe, expect, it } from 'vitest'

import { sparkline } from './sparkline'

describe('sparkline', () => {
  it('рисует замеры и план, пропуски соединяет', () => {
    const result = sparkline(
      [
        { date: '2026-12-01', value: 72, plan: 72 },
        { date: '2026-12-02', value: null, plan: 73 },
        { date: '2026-12-03', value: 74, plan: 74 },
      ],
      104,
      48,
      4,
    )
    expect(result.values).toBe('M4 44 L100 4')
    expect(result.plan).toBe('M4 44 L52 24 L100 4')
    expect(result.last).toEqual({ x: 100, y: 4 })
  })

  it('без плана и с одним значением не падает', () => {
    const result = sparkline([{ date: '2026-12-01', value: 72, plan: null }], 100, 40)
    expect(result.plan).toBe('')
    expect(result.values).toBe('M4 20')
  })

  it('без данных — пусто', () => {
    expect(sparkline([], 100, 40)).toEqual({ values: '', plan: '', last: null })
  })
})
