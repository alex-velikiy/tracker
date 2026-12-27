import { describe, expect, it } from 'vitest'

import { dayLine, recentMarks, weekDays } from '@/lib/home/week'
import type { DayStatus } from '@/lib/scoring/day'

const tasks = [
  { id: 'a', createdDate: '2026-12-01' },
  { id: 'b', createdDate: '2026-12-23' },
]
const statuses = new Map<string, DayStatus>([
  ['a 2026-12-21', 'full'],
  ['a 2026-12-22', 'missed'],
  ['a 2026-12-23', 'min'],
  ['b 2026-12-23', 'rest'],
  ['a 2026-12-24', 'cleared'],
])

describe('weekDays', () => {
  const days = weekDays({ statuses, tasks, today: '2026-12-24' })

  it('неделя с понедельника, сегодня и будущее отличаются', () => {
    expect(days.map((day) => day.date)[0]).toBe('2026-12-21')
    expect(days.map((day) => day.state)).toEqual(['past', 'past', 'past', 'today', 'future', 'future', 'future'])
  })

  it('привычка не учитывается до даты создания', () => {
    expect(days[0]).toMatchObject({ done: 1, total: 1, percent: 100 })
  })

  it('минимум засчитан, отдых не портит день', () => {
    expect(days[2]).toMatchObject({ done: 1, total: 1, percent: 100 })
  })

  it('пропуск и снятая отметка — не сделано', () => {
    expect(days[1]).toMatchObject({ done: 0, total: 1, percent: 0 })
    expect(days[3]).toMatchObject({ done: 0, total: 2, percent: 0 })
  })

  it('без привычек не делит на ноль', () => {
    expect(weekDays({ statuses, tasks: [], today: '2026-12-24' })[0].percent).toBe(0)
  })
})

describe('recentMarks', () => {
  it('от старых к новым, снятая отметка — пусто', () => {
    expect(
      recentMarks({ statuses, taskId: 'a', createdDate: '2026-12-01', today: '2026-12-24', count: 5 }).map((d) => d.mark),
    ).toEqual(['none', 'full', 'missed', 'min', 'none'])
  })
})

describe('dayLine', () => {
  it('пустой день не укоряет', () => {
    expect(dayLine(0, 7)).toBe('Начни с одной, хватит и минимума')
    expect(dayLine(7, 7)).toBe('На сегодня всё')
    expect(dayLine(6, 7)).toBe('Осталась одна')
    expect(dayLine(2, 7)).toBe('Начало есть')
    expect(dayLine(0, 0)).toBe('Привычек пока нет')
  })
})
