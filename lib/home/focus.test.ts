import { describe, expect, it } from 'vitest'

import type { PlanRow } from '@/lib/plan/view'
import type { PlanItem } from '@/lib/types/domain'

import { findWeightMetric, overallLevel, pickMainTask } from './focus'

let counter = 0

function row(title: string, done = false, scope: 'day' | 'week' = 'day'): PlanRow {
  counter += 1
  const item: PlanItem = {
    id: `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`,
    userId: '11111111-1111-4111-8111-111111111111',
    goalId: null,
    title,
    scope,
    date: '2026-12-19',
    doneOn: done ? '2026-12-19' : null,
    createdAt: '2026-12-19T00:00:00Z',
    updatedAt: '2026-12-19T00:00:00Z',
    archivedAt: null,
  }
  return { item, carriedFrom: null }
}

describe('pickMainTask', () => {
  it('берёт первую несделанную задачу дня', () => {
    expect(pickMainTask([row('a', true), row('b'), row('c')], [row('d', false, 'week')])?.title).toBe('b')
  })

  it('без задач дня — первый несделанный шаг недели', () => {
    expect(
      pickMainTask([row('a', true)], [row('d', true, 'week'), row('e', false, 'week')])?.title,
    ).toBe('e')
  })

  it('всё сделано — null', () => {
    expect(pickMainTask([row('a', true)], [])).toBeNull()
  })
})

describe('overallLevel', () => {
  it('складывает уровни и усредняет прогресс', () => {
    expect(
      overallLevel([
        { level: 3, percent: 50 },
        { level: 2, percent: 10 },
      ]),
    ).toEqual({ level: 5, percent: 30 })
  })

  it('без сфер — ноль', () => {
    expect(overallLevel([])).toEqual({ level: 0, percent: 0 })
  })
})

describe('findWeightMetric', () => {
  it('находит «вес» и пропускает архив', () => {
    const metrics = [
      { name: 'Вес', archivedAt: '2026-01-01' },
      { name: 'Шаги', archivedAt: null },
      { name: 'вес утром', archivedAt: null },
    ]
    expect(findWeightMetric(metrics)?.name).toBe('вес утром')
  })
})
