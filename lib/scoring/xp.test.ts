import { describe, expect, it } from 'vitest'

import {
  levelCost,
  levelThreshold,
  sphereProgress,
  sumXp,
  xpBySphere,
} from '@/lib/scoring/xp'

/** База 100 и рост 20 процентов — значения по умолчанию для новой сферы. */
const curve = { xpPerLevel: 100, levelGrowthPercent: 20 }
const flat = { xpPerLevel: 100, levelGrowthPercent: 0 }

function progress(rawXp: number, overrides: Partial<typeof curve> = {}, hpFloor = -50) {
  return sphereProgress({ rawXp, hpFloor, ...curve, ...overrides })
}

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

describe('levelCost', () => {
  it('первый уровень стоит ровно базу', () => {
    expect(levelCost(curve, 0)).toBe(100)
  })

  it('каждый следующий уровень дороже предыдущего', () => {
    expect(levelCost(curve, 1)).toBe(120)
    expect(levelCost(curve, 2)).toBe(144)
    expect(levelCost(curve, 3)).toBe(173)
  })

  it('удваивается примерно за четыре уровня', () => {
    expect(levelCost(curve, 4) / levelCost(curve, 0)).toBeCloseTo(2.07, 1)
  })

  it('при нулевом росте все уровни одинаковы', () => {
    expect(levelCost(flat, 0)).toBe(100)
    expect(levelCost(flat, 7)).toBe(100)
  })

  it('никогда не даёт нулевую цену', () => {
    expect(levelCost({ xpPerLevel: 1, levelGrowthPercent: 0 }, 0)).toBe(1)
  })
})

describe('levelThreshold', () => {
  it('нулевой уровень не стоит ничего', () => {
    expect(levelThreshold(curve, 0)).toBe(0)
  })

  it('накапливает стоимости уровней', () => {
    expect(levelThreshold(curve, 1)).toBe(100)
    expect(levelThreshold(curve, 2)).toBe(220)
    expect(levelThreshold(curve, 3)).toBe(364)
  })

  it('десятый уровень стоит около 2600 XP при базе 100', () => {
    // ориентир: сезон в 90 дней при 30 XP в день
    expect(levelThreshold(curve, 10)).toBeGreaterThan(2500)
    expect(levelThreshold(curve, 10)).toBeLessThan(2700)
  })
})

describe('sphereProgress', () => {
  it('на нуле даёт нулевой уровень', () => {
    const result = progress(0)
    expect(result.level).toBe(0)
    expect(result.percent).toBe(0)
    expect(result.levelSize).toBe(100)
  })

  it('ровно на пороге уровня начинает новый с нуля', () => {
    const result = progress(100)
    expect(result.level).toBe(1)
    expect(result.intoLevel).toBe(0)
    expect(result.percent).toBe(0)
    // следующий уровень уже дороже
    expect(result.levelSize).toBe(120)
  })

  it('на единицу меньше порога уровень ещё не берётся', () => {
    const result = progress(99)
    expect(result.level).toBe(0)
    expect(result.intoLevel).toBe(99)
  })

  it('считает заполненность от стоимости текущего уровня', () => {
    // 220 — порог второго уровня, третий стоит 144
    const result = progress(220 + 72)
    expect(result.level).toBe(2)
    expect(result.levelSize).toBe(144)
    expect(result.intoLevel).toBe(72)
    expect(result.percent).toBe(50)
  })

  it('уровни становятся дороже: та же прибавка XP даёт всё меньше уровней', () => {
    expect(progress(1000).level).toBe(6)
    expect(progress(2000).level).toBe(8)
    expect(progress(3000).level).toBe(10)
  })

  it('при нулевом росте ведёт себя как раньше', () => {
    const result = progress(250, { levelGrowthPercent: 0 })
    expect(result.level).toBe(2)
    expect(result.intoLevel).toBe(50)
    expect(result.levelSize).toBe(100)
    expect(result.percent).toBe(50)
  })

  it('не опускает отображаемое значение ниже пола', () => {
    const result = progress(-300)
    expect(result.rawXp).toBe(-300)
    expect(result.displayXp).toBe(-50)
    expect(result.isAtFloor).toBe(true)
  })

  it('в минусе держит нулевой уровень и пустую полосу', () => {
    const result = progress(-30)
    expect(result.displayXp).toBe(-30)
    expect(result.isAtFloor).toBe(false)
    expect(result.level).toBe(0)
    expect(result.intoLevel).toBe(0)
    expect(result.percent).toBe(0)
  })

  it('не считает пол достигнутым, когда сумма ровно на нём', () => {
    expect(progress(-50).isAtFloor).toBe(false)
  })

  it('работает с нестандартной базой уровня', () => {
    const result = progress(70, { xpPerLevel: 25 })
    // 25 + 30 = 55 за два уровня, третий стоит 36
    expect(result.level).toBe(2)
    expect(result.intoLevel).toBe(15)
    expect(result.levelSize).toBe(36)
  })

  it('не зацикливается на огромных значениях без роста', () => {
    const result = progress(10_000_000, { levelGrowthPercent: 0 })
    expect(result.level).toBeLessThanOrEqual(500)
  })

  it('порог уровня и прогресс согласованы между собой', () => {
    for (const level of [1, 3, 5, 9]) {
      const threshold = levelThreshold(curve, level)
      expect(progress(threshold).level).toBe(level)
      expect(progress(threshold - 1).level).toBe(level - 1)
    }
  })
})
