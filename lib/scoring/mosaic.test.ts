import { describe, expect, it } from 'vitest'

import type { DayStatus } from '@/lib/scoring/day'
import { completion, mosaicWeeks } from '@/lib/scoring/mosaic'

const statuses = new Map<string, DayStatus>([
  ['a 2026-12-21', 'full'],
  ['a 2026-12-22', 'min'],
  ['a 2026-12-23', 'rest'],
  ['a 2026-12-24', 'missed'],
])
const base = { statuses, taskId: 'a', createdDate: '2026-12-16', today: '2026-12-26' }

describe('mosaicWeeks', () => {
  const weeks = mosaicWeeks({ ...base, weeks: 2 })

  it('столбик — неделя с понедельника, текущая последняя', () => {
    expect(weeks).toHaveLength(2)
    expect(weeks[1][0]).toEqual({ date: '2026-12-21', mark: 'full' })
    expect(weeks[1][6]).toEqual({ date: '2026-12-27', mark: 'future' })
  })

  it('до создания привычки — не пропуск', () => {
    expect(weeks[0][0].mark).toBe('before')
    expect(weeks[0][2].mark).toBe('none')
  })

  it('отметка задним числом до даты создания видна', () => {
    const early = new Map<string, DayStatus>([['a 2026-12-14', 'full']])
    expect(mosaicWeeks({ ...base, statuses: early, weeks: 2 })[0][0].mark).toBe('full')
  })
})

describe('completion', () => {
  it('отдых не в знаменателе, сегодня без отметки не пропуск', () => {
    expect(completion({ ...base, from: '2026-12-21', to: '2026-12-26' })).toEqual({
      full: 1,
      min: 1,
      rest: 1,
      missed: 2,
      percent: 50,
    })
  })

  it('период до создания привычки обрезается', () => {
    expect(completion({ ...base, from: '2026-12-01', to: '2026-12-17' }).missed).toBe(2)
  })

  it('нет дней — нет процента', () => {
    expect(completion({ ...base, from: '2026-12-26', to: '2026-12-26' }).percent).toBeNull()
  })
})
