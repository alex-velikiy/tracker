import { describe, expect, it } from 'vitest'

import {
  countDone,
  nextWeekItems,
  postponedDate,
  todayRows,
  upcomingDays,
  weekRows,
} from '@/lib/plan/view'
import type { PlanItem } from '@/lib/types/domain'

let counter = 0

function item(partial: Partial<PlanItem> & Pick<PlanItem, 'date'>): PlanItem {
  counter += 1
  return {
    id: `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`,
    userId: '00000000-0000-4000-8000-000000000999',
    goalId: null,
    title: `Пункт ${counter}`,
    scope: 'day',
    doneOn: null,
    createdAt: `2026-12-01T00:00:${String(counter % 60).padStart(2, '0')}Z`,
    updatedAt: '2026-12-01T00:00:00Z',
    archivedAt: null,
    ...partial,
  }
}

// 16.12.2026 — среда, неделя начинается 14.12
const TODAY = '2026-12-16'

describe('todayRows', () => {
  it('показывает задачи на сегодня', () => {
    const today = item({ date: TODAY })
    const tomorrow = item({ date: '2026-12-17' })
    expect(todayRows([today, tomorrow], TODAY).map((row) => row.item.id)).toEqual([today.id])
  })

  it('переносит несделанное из прошлых дней и помечает, откуда', () => {
    const old = item({ date: '2026-12-10' })
    const rows = todayRows([old], TODAY)
    expect(rows).toHaveLength(1)
    expect(rows[0].carriedFrom).toBe('2026-12-10')
  })

  it('не тащит то, что сделано в прошлом', () => {
    const doneEarlier = item({ date: '2026-12-10', doneOn: '2026-12-12' })
    expect(todayRows([doneEarlier], TODAY)).toEqual([])
  })

  it('оставляет на экране старое, сделанное сегодня', () => {
    const doneToday = item({ date: '2026-12-10', doneOn: TODAY })
    expect(todayRows([doneToday], TODAY)).toHaveLength(1)
  })

  it('не показывает убранное и шаги недели', () => {
    const archived = item({ date: TODAY, archivedAt: '2026-12-16T05:00:00Z' })
    const week = item({ date: '2026-12-14', scope: 'week' })
    expect(todayRows([archived, week], TODAY)).toEqual([])
  })

  it('ставит несделанное выше сделанного, старое выше нового', () => {
    const done = item({ date: TODAY, doneOn: TODAY })
    const fresh = item({ date: TODAY })
    const old = item({ date: '2026-12-15' })
    expect(todayRows([done, fresh, old], TODAY).map((row) => row.item.id)).toEqual([
      old.id,
      fresh.id,
      done.id,
    ])
  })
})

describe('weekRows', () => {
  it('берёт шаги текущей недели и несделанные с прошлых', () => {
    const current = item({ date: '2026-12-14', scope: 'week' })
    const last = item({ date: '2026-12-07', scope: 'week' })
    const lastDone = item({ date: '2026-12-07', scope: 'week', doneOn: '2026-12-11' })
    const next = item({ date: '2026-12-21', scope: 'week' })

    const rows = weekRows([current, last, lastDone, next], TODAY)
    expect(rows.map((row) => row.item.id)).toEqual([last.id, current.id])
    expect(rows[0].carriedFrom).toBe('2026-12-07')
    expect(rows[1].carriedFrom).toBeNull()
  })

  it('шаг прошлой недели, сделанный на этой, остаётся отмеченным', () => {
    const last = item({ date: '2026-12-07', scope: 'week', doneOn: '2026-12-15' })
    expect(weekRows([last], TODAY)).toHaveLength(1)
  })

  it('переход через новый год', () => {
    const step = item({ date: '2026-12-28', scope: 'week' })
    expect(weekRows([step], '2027-01-01')).toHaveLength(1)
  })
})

describe('upcomingDays', () => {
  it('группирует следующие 7 дней по датам, без сегодня', () => {
    const today = item({ date: TODAY })
    const a = item({ date: '2026-12-18' })
    const b = item({ date: '2026-12-17' })
    const c = item({ date: '2026-12-18' })
    const far = item({ date: '2026-12-30' })

    const days = upcomingDays([today, a, b, c, far], TODAY)
    expect(days.map((day) => day.date)).toEqual(['2026-12-17', '2026-12-18'])
    expect(days[1].items.map((entry) => entry.id)).toEqual([a.id, c.id])
  })
})

describe('nextWeekItems', () => {
  it('только шаги на следующий понедельник', () => {
    const next = item({ date: '2026-12-21', scope: 'week' })
    const current = item({ date: '2026-12-14', scope: 'week' })
    expect(nextWeekItems([next, current], TODAY).map((entry) => entry.id)).toEqual([next.id])
  })
})

describe('postponedDate', () => {
  it('задача — на завтра от сегодня, а не от старой даты', () => {
    expect(postponedDate('day', TODAY)).toBe('2026-12-17')
  })

  it('шаг — на понедельник следующей недели', () => {
    expect(postponedDate('week', TODAY)).toBe('2026-12-21')
    expect(postponedDate('week', '2026-12-31')).toBe('2027-01-04')
  })
})

describe('countDone', () => {
  it('считает отмеченное', () => {
    const rows = todayRows([item({ date: TODAY, doneOn: TODAY }), item({ date: TODAY })], TODAY)
    expect(countDone(rows)).toEqual({ done: 1, total: 2 })
  })
})
