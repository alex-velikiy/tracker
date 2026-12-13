import { describe, expect, it } from 'vitest'

import { daysBetween } from '@/lib/dates/day'
import {
  buildMetricSeries,
  chartWindow,
  goalMode,
  planValueAt,
  startPoint,
  summarizeMetric,
  type MetricGoal,
} from '@/lib/metrics/summary'

const weightGoal: MetricGoal = {
  startValue: 73,
  startDate: '2026-12-13',
  targetValue: 80,
  targetDate: '2027-06-30',
  higherIsBetter: true,
}

const caloriesNorm: MetricGoal = {
  startValue: null,
  startDate: null,
  targetValue: 2800,
  targetDate: null,
  higherIsBetter: true,
}

const noGoal: MetricGoal = {
  startValue: null,
  startDate: null,
  targetValue: null,
  targetDate: null,
  higherIsBetter: true,
}

describe('daysBetween', () => {
  it('считает дни через границу года и високосный февраль', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1)
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2)
    expect(daysBetween('2027-02-28', '2027-03-01')).toBe(1)
    expect(daysBetween('2027-01-10', '2027-01-01')).toBe(-9)
  })
})

describe('goalMode', () => {
  it('различает траекторию, норму и наблюдение', () => {
    expect(goalMode(weightGoal)).toBe('trend')
    expect(goalMode(caloriesNorm)).toBe('norm')
    expect(goalMode(noGoal)).toBe('none')
  })
})

describe('planValueAt', () => {
  const start = startPoint(weightGoal, [])

  it('идёт прямой от старта к цели', () => {
    expect(planValueAt(weightGoal, start, '2026-12-13')).toBe(73)
    expect(planValueAt(weightGoal, start, '2027-06-30')).toBe(80)
    const total = daysBetween('2026-12-13', '2027-06-30')
    const half = planValueAt(weightGoal, start, '2027-03-23')
    expect(half).toBeCloseTo(73 + (7 * daysBetween('2026-12-13', '2027-03-23')) / total, 6)
  })

  it('до старта держит стартовое значение, после срока — цель', () => {
    expect(planValueAt(weightGoal, start, '2026-01-01')).toBe(73)
    expect(planValueAt(weightGoal, start, '2027-12-01')).toBe(80)
  })

  it('у нормы план — сама норма', () => {
    expect(planValueAt(caloriesNorm, null, '2026-12-13')).toBe(2800)
  })

  it('без цели плана нет', () => {
    expect(planValueAt(noGoal, null, '2026-12-13')).toBeNull()
  })
})

describe('startPoint', () => {
  it('без явного старта берёт первый замер', () => {
    const goal = { ...weightGoal, startValue: null, startDate: null }
    expect(
      startPoint(goal, [
        { date: '2026-12-20', value: 74 },
        { date: '2026-12-15', value: 73.4 },
      ]),
    ).toEqual({ date: '2026-12-15', value: 73.4 })
  })
})

describe('summarizeMetric', () => {
  it('траектория: впереди плана, прогресс и остаток', () => {
    const summary = summarizeMetric({
      goal: weightGoal,
      values: [
        { date: '2026-12-13', value: 73 },
        { date: '2027-01-12', value: 75 },
      ],
      today: '2027-01-12',
    })

    expect(summary.mode).toBe('trend')
    expect(summary.latest).toEqual({ date: '2027-01-12', value: 75 })
    expect(summary.remaining).toBe(5)
    expect(summary.progressPercent).toBeCloseTo((2 / 7) * 100, 6)
    expect(summary.aheadBy).toBeGreaterThan(0)
    expect(summary.change30).toBe(2)
    expect(summary.daysLeft).toBe(daysBetween('2027-01-12', '2027-06-30'))
  })

  it('снижение веса: ниже плана — значит впереди', () => {
    const cut: MetricGoal = { ...weightGoal, startValue: 90, targetValue: 80 }
    const summary = summarizeMetric({
      goal: cut,
      values: [{ date: '2027-01-12', value: 87 }],
      today: '2027-01-12',
    })

    expect(summary.planToday).toBeGreaterThan(87)
    expect(summary.aheadBy).toBeGreaterThan(0)
  })

  it('норма: среднее за неделю и дни с выполненной нормой', () => {
    const summary = summarizeMetric({
      goal: caloriesNorm,
      values: [
        { date: '2026-12-01', value: 5000 }, // старше недели — не считается
        { date: '2026-12-10', value: 3000 },
        { date: '2026-12-11', value: 2500 },
        { date: '2026-12-13', value: 2900 },
      ],
      today: '2026-12-13',
    })

    expect(summary.filled7).toBe(3)
    expect(summary.average7).toBeCloseTo(2800, 6)
    expect(summary.normHits7).toBe(2)
    expect(summary.aheadBy).toBeCloseTo(0, 6)
  })

  it('норма «не больше»', () => {
    const sugar: MetricGoal = { ...caloriesNorm, targetValue: 30, higherIsBetter: false }
    const summary = summarizeMetric({
      goal: sugar,
      values: [
        { date: '2026-12-12', value: 20 },
        { date: '2026-12-13', value: 40 },
      ],
      today: '2026-12-13',
    })

    expect(summary.normHits7).toBe(1)
    expect(summary.aheadBy).toBeCloseTo(0, 6)
  })

  it('значения из будущего не учитываются', () => {
    const summary = summarizeMetric({
      goal: noGoal,
      values: [
        { date: '2026-12-13', value: 1 },
        { date: '2026-12-20', value: 2 },
      ],
      today: '2026-12-13',
    })

    expect(summary.latest?.value).toBe(1)
  })

  it('без замеров не падает', () => {
    const summary = summarizeMetric({ goal: weightGoal, values: [], today: '2026-12-13' })
    expect(summary.latest).toBeNull()
    expect(summary.aheadBy).toBeNull()
    expect(summary.progressPercent).toBeNull()
  })
})

describe('buildMetricSeries', () => {
  it('точка на каждый день, пропуски — null, план на всём окне', () => {
    const points = buildMetricSeries({
      goal: weightGoal,
      values: [{ date: '2026-12-14', value: 73.2 }],
      fromDate: '2026-12-13',
      toDate: '2026-12-15',
    })

    expect(points.map((point) => point.date)).toEqual([
      '2026-12-13',
      '2026-12-14',
      '2026-12-15',
    ])
    expect(points.map((point) => point.value)).toEqual([null, 73.2, null])
    expect(points[0].plan).toBe(73)
  })
})

describe('chartWindow', () => {
  it('у траектории тянется до срока', () => {
    expect(
      chartWindow({ goal: weightGoal, values: [], today: '2026-12-20', maxDays: 120 }),
    ).toEqual({ fromDate: '2026-12-13', toDate: '2027-06-30' })
  })

  it('без цели — последние 30 дней', () => {
    expect(
      chartWindow({ goal: noGoal, values: [], today: '2026-12-31', maxDays: 120 }),
    ).toEqual({ fromDate: '2026-12-02', toDate: '2026-12-31' })
  })
})
