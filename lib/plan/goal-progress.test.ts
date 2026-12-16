import { describe, expect, it } from 'vitest'

import { goalDeadline, goalProgress } from '@/lib/plan/goal-progress'
import type { Goal, Metric } from '@/lib/types/domain'

const goal: Goal = {
  id: '00000000-0000-4000-8000-000000000001',
  userId: '00000000-0000-4000-8000-000000000999',
  title: 'Вес 80 кг',
  why: null,
  metricId: '00000000-0000-4000-8000-000000000002',
  targetDate: null,
  sortOrder: 0,
  doneOn: null,
  createdAt: '2026-12-16T00:00:00Z',
  updatedAt: '2026-12-16T00:00:00Z',
  archivedAt: null,
}

const weight: Metric = {
  id: '00000000-0000-4000-8000-000000000002',
  userId: '00000000-0000-4000-8000-000000000999',
  name: 'Вес',
  unit: 'кг',
  color: '#10b981',
  sortOrder: 0,
  startValue: 72,
  startDate: '2026-12-01',
  targetValue: 80,
  targetDate: '2027-06-30',
  higherIsBetter: true,
  quickEntry: true,
  source: null,
  sourceKey: null,
  createdAt: '2026-12-01T00:00:00Z',
  archivedAt: null,
}

describe('goalDeadline', () => {
  it('пишет срок и сколько осталось', () => {
    expect(goalDeadline('2026-12-20', '2026-12-16')).toBe('до 20 декабря · осталось 4 дня')
    expect(goalDeadline('2027-06-30', '2026-12-16')).toBe('до 30 июня 2027 · осталось 196 дней')
  })

  it('без срока — ничего, прошедший — спокойно', () => {
    expect(goalDeadline(null, '2026-12-16')).toBeNull()
    expect(goalDeadline('2026-12-10', '2026-12-16')).toBe('срок был 10 декабря')
    expect(goalDeadline('2026-12-16', '2026-12-16')).toBe('срок сегодня')
  })
})

describe('goalProgress', () => {
  it('без показателя — только срок', () => {
    const result = goalProgress({
      goal: { ...goal, metricId: null, targetDate: '2027-01-31' },
      metric: null,
      values: [],
      today: '2026-12-16',
    })
    expect(result.progress).toBeNull()
    expect(result.percent).toBeNull()
    expect(result.deadline).toContain('31 января 2027')
  })

  it('берёт прогресс и срок из показателя', () => {
    const result = goalProgress({
      goal,
      metric: weight,
      values: [{ date: '2026-12-14', value: 72.5 }],
      today: '2026-12-16',
    })
    expect(result.progress).toContain('72,5 кг из 80 кг')
    expect(result.progress).toContain('по плану')
    expect(result.percent).toBeCloseTo(6.25, 1)
    expect(result.deadline).toContain('30 июня 2027')
  })

  it('показатель без замеров не притворяется нулём', () => {
    const result = goalProgress({ goal, metric: weight, values: [], today: '2026-12-16' })
    expect(result.progress).toBe('Вес: замеров ещё нет')
    expect(result.percent).toBeNull()
  })
})
