import { describe, expect, it } from 'vitest'

import {
  adhocCountByTask,
  dayStatusByTask,
  isMarked,
  xpForDate,
} from '@/lib/scoring/day'
import type { Entry, EntryStatus } from '@/lib/types/domain'

const TODAY = '2026-08-16'
const YESTERDAY = '2026-08-15'
const TASK = '33333333-3333-4333-8333-333333333333'
const OTHER_TASK = '33333333-3333-4333-8333-333333333334'

let sequence = 0

function entry(partial: {
  taskId?: string | null
  date?: string
  status: EntryStatus
  xpDelta: number
}): Entry {
  sequence += 1
  return {
    id: `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`,
    userId: '11111111-1111-4111-8111-111111111111',
    sphereId: '22222222-2222-4222-8222-222222222222',
    taskId: partial.taskId === undefined ? TASK : partial.taskId,
    seasonId: '44444444-4444-4444-8444-444444444444',
    date: partial.date ?? TODAY,
    status: partial.status,
    xpDelta: partial.xpDelta,
    note: null,
    // порядок записей задаётся возрастающим created_at
    createdAt: `2026-08-16T00:00:${String(sequence).padStart(2, '0')}Z`,
  }
}

describe('dayStatusByTask', () => {
  it('на пустом журнале не знает ни одного статуса', () => {
    expect(dayStatusByTask([], TODAY).size).toBe(0)
  })

  it('берёт статус отметки', () => {
    const entries = [entry({ status: 'full', xpDelta: 15 })]
    expect(dayStatusByTask(entries, TODAY).get(TASK)).toBe('full')
  })

  it('после переотметки показывает последний статус, а не первый', () => {
    const entries = [
      entry({ status: 'full', xpDelta: 15 }),
      entry({ status: 'adjustment', xpDelta: -15 }),
      entry({ status: 'min', xpDelta: 5 }),
    ]

    expect(dayStatusByTask(entries, TODAY).get(TASK)).toBe('min')
    // и XP сходится к весу последней отметки
    expect(xpForDate(entries, TODAY)).toBe(5)
  })

  it('компенсирующая запись сама по себе статус не меняет', () => {
    const entries = [
      entry({ status: 'full', xpDelta: 15 }),
      entry({ status: 'adjustment', xpDelta: -15 }),
    ]

    expect(dayStatusByTask(entries, TODAY).get(TASK)).toBe('full')
  })

  it('отметка поверх пропуска перекрывает штраф', () => {
    const entries = [
      entry({ status: 'missed', xpDelta: -5 }),
      entry({ status: 'adjustment', xpDelta: 5 }),
      entry({ status: 'full', xpDelta: 15 }),
    ]

    expect(dayStatusByTask(entries, TODAY).get(TASK)).toBe('full')
    expect(xpForDate(entries, TODAY)).toBe(15)
  })

  it('не путает дни', () => {
    const entries = [
      entry({ status: 'missed', xpDelta: -5, date: YESTERDAY }),
      entry({ status: 'full', xpDelta: 15 }),
    ]

    expect(dayStatusByTask(entries, TODAY).get(TASK)).toBe('full')
    expect(dayStatusByTask(entries, YESTERDAY).get(TASK)).toBe('missed')
  })

  it('не путает задачи', () => {
    const entries = [
      entry({ status: 'full', xpDelta: 15 }),
      entry({ status: 'min', xpDelta: 3, taskId: OTHER_TASK }),
    ]

    const statuses = dayStatusByTask(entries, TODAY)
    expect(statuses.get(TASK)).toBe('full')
    expect(statuses.get(OTHER_TASK)).toBe('min')
  })

  it('игнорирует ручную корректировку без задачи', () => {
    const entries = [entry({ status: 'adjustment', xpDelta: -20, taskId: null })]
    expect(dayStatusByTask(entries, TODAY).size).toBe(0)
  })

  it('не зависит от порядка записей во входном массиве', () => {
    const first = entry({ status: 'full', xpDelta: 15 })
    const compensation = entry({ status: 'adjustment', xpDelta: -15 })
    const second = entry({ status: 'min', xpDelta: 5 })

    const shuffled = [second, first, compensation]
    expect(dayStatusByTask(shuffled, TODAY).get(TASK)).toBe('min')
  })
})

describe('снятие отметки', () => {
  it('возвращает день в неотмеченное состояние и обнуляет XP', () => {
    const entries = [
      entry({ status: 'full', xpDelta: 15 }),
      entry({ status: 'cleared', xpDelta: -15 }),
    ]

    expect(dayStatusByTask(entries, TODAY).get(TASK)).toBe('cleared')
    expect(isMarked(dayStatusByTask(entries, TODAY).get(TASK))).toBe(false)
    expect(xpForDate(entries, TODAY)).toBe(0)
  })

  it('после снятия можно отметить заново', () => {
    const entries = [
      entry({ status: 'full', xpDelta: 15 }),
      entry({ status: 'cleared', xpDelta: -15 }),
      entry({ status: 'min', xpDelta: 5 }),
    ]

    expect(dayStatusByTask(entries, TODAY).get(TASK)).toBe('min')
    expect(xpForDate(entries, TODAY)).toBe(5)
  })

  it('снятие после переотметки обнуляет весь день, а не последнюю запись', () => {
    const entries = [
      entry({ status: 'full', xpDelta: 15 }),
      entry({ status: 'adjustment', xpDelta: -15 }),
      entry({ status: 'min', xpDelta: 5 }),
      // clear_daily компенсирует сумму по дню, а она здесь равна 5
      entry({ status: 'cleared', xpDelta: -5 }),
    ]

    expect(xpForDate(entries, TODAY)).toBe(0)
    expect(isMarked(dayStatusByTask(entries, TODAY).get(TASK))).toBe(false)
  })
})

describe('isMarked', () => {
  it('считает выполненными только full и min', () => {
    expect(isMarked('full')).toBe(true)
    expect(isMarked('min')).toBe(true)
    expect(isMarked('missed')).toBe(false)
    expect(isMarked('rest')).toBe(false)
    expect(isMarked('cleared')).toBe(false)
    expect(isMarked(undefined)).toBe(false)
  })
})

describe('adhocCountByTask', () => {
  it('считает отметки за день по каждому событию', () => {
    const entries = [
      entry({ status: 'adhoc', xpDelta: 5 }),
      entry({ status: 'adhoc', xpDelta: 5 }),
      entry({ status: 'adhoc', xpDelta: 5, date: YESTERDAY }),
      entry({ status: 'adhoc', xpDelta: -20, taskId: OTHER_TASK }),
    ]

    const counts = adhocCountByTask(entries, TODAY)
    expect(counts.get(TASK)).toBe(2)
    expect(counts.get(OTHER_TASK)).toBe(1)
  })
})

describe('xpForDate', () => {
  it('складывает всё, что случилось за день', () => {
    const entries = [
      entry({ status: 'full', xpDelta: 15 }),
      entry({ status: 'adhoc', xpDelta: -20 }),
      entry({ status: 'full', xpDelta: 100, date: YESTERDAY }),
    ]

    expect(xpForDate(entries, TODAY)).toBe(-5)
  })
})
