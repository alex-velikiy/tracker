import { describe, expect, it } from 'vitest'

import { sphereProgress, sumXp, xpBySphere } from '@/lib/scoring/xp'

describe('sumXp', () => {
  it('складывает плюсы и минусы', () => {
    expect(sumXp([{ xpDelta: 15 }, { xpDelta: -5 }, { xpDelta: 5 }])).toBe(15)
  })

  it('на пустом журнале даёт ноль', () => {
    expect(sumXp([])).toBe(0)
  })
})

describe('xpBySphere', () => {
  it('разносит записи по сферам', () => {
    const totals = xpBySphere([
      { sphereId: 'a', xpDelta: 10 },
      { sphereId: 'b', xpDelta: -20 },
      { sphereId: 'a', xpDelta: 5 },
    ])

    expect(totals.get('a')).toBe(15)
    expect(totals.get('b')).toBe(-20)
    expect(totals.size).toBe(2)
  })
})

describe('sphereProgress', () => {
  it('считает уровень и заполненность', () => {
    const progress = sphereProgress(250, 100, -50)

    expect(progress.level).toBe(2)
    expect(progress.intoLevel).toBe(50)
    expect(progress.percent).toBe(50)
    expect(progress.displayXp).toBe(250)
    expect(progress.isAtFloor).toBe(false)
  })

  it('ровно на границе уровня начинает новый с нуля', () => {
    const progress = sphereProgress(200, 100, -50)

    expect(progress.level).toBe(2)
    expect(progress.intoLevel).toBe(0)
    expect(progress.percent).toBe(0)
  })

  it('на нуле даёт нулевой уровень', () => {
    const progress = sphereProgress(0, 100, -50)

    expect(progress.level).toBe(0)
    expect(progress.percent).toBe(0)
  })

  it('не опускает отображаемое значение ниже пола', () => {
    const progress = sphereProgress(-300, 100, -50)

    // журнал честный
    expect(progress.rawXp).toBe(-300)
    // а показывается пол
    expect(progress.displayXp).toBe(-50)
    expect(progress.isAtFloor).toBe(true)
  })

  it('в минусе держит нулевой уровень и пустую полосу', () => {
    const progress = sphereProgress(-30, 100, -50)

    expect(progress.displayXp).toBe(-30)
    expect(progress.isAtFloor).toBe(false)
    expect(progress.level).toBe(0)
    expect(progress.intoLevel).toBe(0)
    expect(progress.percent).toBe(0)
  })

  it('не считает пол достигнутым, когда сумма ровно на нём', () => {
    const progress = sphereProgress(-50, 100, -50)

    expect(progress.displayXp).toBe(-50)
    expect(progress.isAtFloor).toBe(false)
  })

  it('работает с нестандартным размером уровня', () => {
    const progress = sphereProgress(70, 25, -50)

    expect(progress.level).toBe(2)
    expect(progress.intoLevel).toBe(20)
    expect(progress.percent).toBe(80)
  })
})
