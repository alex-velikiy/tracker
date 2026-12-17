import { describe, expect, it } from 'vitest'

import {
  formatSetResults,
  isoWeekday,
  lastHint,
  lastResult,
  setCells,
  weekSummary,
  workoutFor,
  workoutProgress,
} from '@/lib/training/today'
import type { WorkoutDay, WorkoutExercise, WorkoutSet } from '@/lib/types/domain'

const USER = '00000000-0000-4000-8000-000000000999'
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

const monday: WorkoutDay = { id: id(1), userId: USER, weekday: 1, title: 'Верх', sortOrder: 0, archivedAt: null }
const wednesday: WorkoutDay = { id: id(2), userId: USER, weekday: 3, title: 'Ноги', sortOrder: 1, archivedAt: null }
const sunday: WorkoutDay = { id: id(3), userId: USER, weekday: 7, title: 'Отдых', sortOrder: 2, archivedAt: null }
const days = [monday, wednesday, sunday]

const pullups: WorkoutExercise = { id: id(11), userId: USER, dayId: monday.id, name: 'Подтягивания', sets: 3, target: '5–8', note: null, sortOrder: 0, archivedAt: null }
const pushups: WorkoutExercise = { id: id(12), userId: USER, dayId: monday.id, name: 'Отжимания', sets: 2, target: null, note: null, sortOrder: 1, archivedAt: null }
const squats: WorkoutExercise = { id: id(13), userId: USER, dayId: wednesday.id, name: 'Приседания', sets: 1, target: null, note: null, sortOrder: 0, archivedAt: null }
// то же упражнение из старой версии программы
const oldPullups: WorkoutExercise = { ...pullups, id: id(14), name: 'подтягивания ', archivedAt: '2026-12-01T00:00:00Z' }
const exercises = [pullups, pushups, squats, oldPullups]

let counter = 100
function set(partial: Pick<WorkoutSet, 'exerciseId' | 'date' | 'setNo'> & Partial<WorkoutSet>): WorkoutSet {
  counter += 1
  return { id: id(counter), value: null, weight: null, done: true, ...partial }
}

describe('isoWeekday', () => {
  it('понедельник — 1, воскресенье — 7', () => {
    expect(isoWeekday('2026-12-14')).toBe(1)
    expect(isoWeekday('2026-12-20')).toBe(7)
  })
})

describe('workoutFor', () => {
  it('находит тренировку дня и упражнения по порядку', () => {
    const workout = workoutFor('2026-12-14', days, [pushups, pullups, oldPullups])
    expect(workout?.day.title).toBe('Верх')
    expect(workout?.exercises.map((exercise) => exercise.name)).toEqual(['Подтягивания', 'Отжимания'])
  })

  it('в день без программы — отдых', () => {
    expect(workoutFor('2026-12-15', days, exercises)).toBeNull()
  })
})

describe('setCells и workoutProgress', () => {
  const sets = [
    set({ exerciseId: pullups.id, date: '2026-12-14', setNo: 1, value: 7 }),
    set({ exerciseId: pullups.id, date: '2026-12-14', setNo: 2, value: 6, done: false }),
    set({ exerciseId: pushups.id, date: '2026-12-14', setNo: 1, value: null }),
  ]

  it('пустые подходы заполняются', () => {
    expect(setCells(pullups, sets, '2026-12-14')).toEqual([
      { setNo: 1, value: 7, weight: null, done: true },
      { setNo: 2, value: 6, weight: null, done: false },
      { setNo: 3, value: null, weight: null, done: false },
    ])
  })

  it('считает галочки', () => {
    const workout = workoutFor('2026-12-14', days, exercises)
    expect(workoutProgress(workout, sets, '2026-12-14')).toEqual({ done: 2, total: 5 })
    expect(workoutProgress(null, sets, '2026-12-14')).toEqual({ done: 0, total: 0 })
  })
})

describe('lastResult', () => {
  it('берёт последний прошлый день, в том числе из старой версии программы', () => {
    const sets = [
      set({ exerciseId: oldPullups.id, date: '2026-12-07', setNo: 2, value: 5 }),
      set({ exerciseId: oldPullups.id, date: '2026-12-07', setNo: 1, value: 6 }),
      set({ exerciseId: pullups.id, date: '2026-11-30', setNo: 1, value: 4 }),
      set({ exerciseId: pullups.id, date: '2026-12-14', setNo: 1, value: 8 }),
    ]
    expect(lastResult(pullups, exercises, sets, '2026-12-14')).toEqual({
      date: '2026-12-07',
      setNos: [1, 2],
      values: [6, 5],
      weights: [null, null],
    })
  })

  it('нет истории — null', () => {
    expect(lastResult(squats, exercises, [], '2026-12-14')).toBeNull()
  })
})

describe('weekSummary', () => {
  it('показывает неделю: сделано, пропуск, сегодня, отдых', () => {
    const sets = [
      ...[1, 2, 3].map((setNo) => set({ exerciseId: pullups.id, date: '2026-12-14', setNo })),
      ...[1, 2].map((setNo) => set({ exerciseId: pushups.id, date: '2026-12-14', setNo })),
    ]
    const week = weekSummary('2026-12-16', days, exercises, sets)
    expect(week.map((day) => day.state)).toEqual([
      'done', 'rest', 'today', 'rest', 'rest', 'rest', 'rest',
    ])
    expect(week[6].title).toBe('Отдых')

    const later = weekSummary('2026-12-18', days, exercises, [])
    expect(later[0].state).toBe('missed')
    expect(later[2].state).toBe('missed')
  })
})

describe('formatSetResults', () => {
  it('без веса — только повторы', () => {
    expect(formatSetResults([7, 6, null], [null, null, null])).toBe('7, 6, ✓')
  })
  it('один вес на все подходы пишется один раз', () => {
    expect(formatSetResults([10, 9, 8], [16, 16, 16])).toBe('10, 9, 8 · 16 кг')
  })
  it('разный вес — у каждого подхода свой', () => {
    expect(formatSetResults([10, 9, 8], [16, 17.5, null])).toBe('10 по 16 кг, 9 по 17,5 кг, 8')
  })
})

describe('lastHint', () => {
  const last = { setNos: [1, 3], values: [10, 8], weights: [16, null] }
  it('ищет по номеру подхода', () => {
    expect(lastHint(last, 1)).toEqual({ value: 10, weight: 16 })
    expect(lastHint(last, 3)).toEqual({ value: 8, weight: 16 })
    expect(lastHint(last, 2)).toEqual({ value: null, weight: 16 })
  })
  it('без прошлого раза — пусто', () => {
    expect(lastHint(null, 1)).toEqual({ value: null, weight: null })
  })
})
