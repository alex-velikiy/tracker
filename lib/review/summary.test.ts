import { describe, expect, it } from 'vitest'

import type { Entry, EntryStatus, PlanItem, WorkoutDay, WorkoutExercise, WorkoutSet } from '@/lib/types/domain'

import { parseSteps, reviewReminder, reviewWeekStart, summarizeWeek, weekFocus } from './summary'

const USER = '00000000-0000-4000-8000-000000000999'
let counter = 0
const id = () => {
  counter += 1
  return `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`
}

const HABIT = id()

function entry(date: string, status: EntryStatus, taskId = HABIT): Entry {
  return {
    id: id(),
    userId: USER,
    sphereId: id(),
    taskId,
    seasonId: id(),
    date,
    status,
    xpDelta: 0,
    note: null,
    createdAt: `${date}T10:00:00Z`,
  }
}

function plan(partial: Partial<PlanItem> & Pick<PlanItem, 'scope' | 'date'>): PlanItem {
  return {
    id: id(),
    userId: USER,
    goalId: null,
    title: 'x',
    doneOn: null,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    archivedAt: null,
    ...partial,
  }
}

const monday: WorkoutDay = { id: id(), userId: USER, weekday: 1, title: 'Верх', sortOrder: 0, archivedAt: null }
const friday: WorkoutDay = { id: id(), userId: USER, weekday: 5, title: 'Низ', sortOrder: 1, archivedAt: null }
const pull: WorkoutExercise = { id: id(), userId: USER, dayId: monday.id, name: 'Подтягивания', sets: 1, target: null, note: null, sortOrder: 0, archivedAt: null }
const squat: WorkoutExercise = { id: id(), userId: USER, dayId: friday.id, name: 'Присед', sets: 1, target: null, note: null, sortOrder: 0, archivedAt: null }

function set(exerciseId: string, date: string): WorkoutSet {
  return { id: id(), exerciseId, date, setNo: 1, value: 10, weight: null, done: true }
}

describe('reviewWeekStart', () => {
  it('со среды по воскресенье — текущая неделя', () => {
    expect(reviewWeekStart('2026-12-20')).toBe('2026-12-14')
    expect(reviewWeekStart('2026-12-16')).toBe('2026-12-14')
  })

  it('в понедельник и вторник — прошлая неделя', () => {
    expect(reviewWeekStart('2026-12-21')).toBe('2026-12-14')
    expect(reviewWeekStart('2026-12-22')).toBe('2026-12-14')
  })
})

describe('summarizeWeek', () => {
  it('считает привычки, план, тренировки и вес за неделю', () => {
    const summary = summarizeWeek({
      weekStart: '2026-12-14',
      today: '2026-12-20',
      entries: [
        entry('2026-12-14', 'full'),
        entry('2026-12-15', 'min'),
        entry('2026-12-16', 'missed'),
        entry('2026-12-17', 'rest'),
        entry('2026-12-13', 'full'), // прошлая неделя
        entry('2026-12-15', 'full', id()), // не привычка из списка
      ],
      dailyTaskIds: new Set([HABIT]),
      planItems: [
        plan({ scope: 'week', date: '2026-12-14', doneOn: '2026-12-18' }),
        plan({ scope: 'week', date: '2026-12-14' }),
        plan({ scope: 'day', date: '2026-12-16', doneOn: '2026-12-16' }),
        plan({ scope: 'day', date: '2026-12-21' }), // следующая неделя
        plan({ scope: 'week', date: '2026-12-14', archivedAt: '2026-12-15T00:00:00Z' }),
      ],
      program: { days: [monday, friday], exercises: [pull, squat] },
      workoutSets: [set(pull.id, '2026-12-14')],
      weightValues: [
        { date: '2026-12-19', value: 73.1 },
        { date: '2026-12-14', value: 72.5 },
        { date: '2026-12-10', value: 72 },
      ],
    })

    expect(summary).toEqual({
      habits: { done: 1, min: 1, missed: 1, rest: 1 },
      plan: { done: 2, total: 3 },
      workouts: { done: 1, partial: 0, planned: 2 },
      weight: { first: 72.5, last: 73.1 },
    })
  })

  it('без замеров веса — null', () => {
    const summary = summarizeWeek({
      weekStart: '2026-12-14',
      today: '2026-12-16',
      entries: [],
      dailyTaskIds: new Set(),
      planItems: [],
      program: { days: [], exercises: [] },
      workoutSets: [],
      weightValues: [],
    })
    expect(summary.weight).toBeNull()
    expect(summary.workouts).toEqual({ done: 0, partial: 0, planned: 0 })
  })
})

describe('parseSteps', () => {
  it('строка — шаг, без маркеров, пустых строк и повторов', () => {
    expect(parseSteps('- 4 тренировки\n\n2) Пост про КСП\n• Ещё  шаг\nеще шаг\n')).toEqual([
      '4 тренировки',
      'Пост про КСП',
      'Ещё  шаг',
    ])
  })
})

describe('reviewReminder', () => {
  it('в воскресенье напоминает про эту неделю, пока разбора нет', () => {
    expect(reviewReminder([], '2026-12-20')).toBe('this-week')
    expect(reviewReminder([{ weekStart: '2026-12-14' }], '2026-12-20')).toBeNull()
  })

  it('в пн и вт — про прошлую, со среды по субботу молчит', () => {
    expect(reviewReminder([], '2026-12-21')).toBe('last-week')
    expect(reviewReminder([{ weekStart: '2026-12-14' }], '2026-12-22')).toBeNull()
    expect(reviewReminder([], '2026-12-23')).toBeNull()
    expect(reviewReminder([], '2026-12-26')).toBeNull()
  })
})

describe('weekFocus', () => {
  const reviews = [
    { weekStart: '2026-12-14', focus: 'Запустить подписку' },
    { weekStart: '2026-12-07', focus: 'старое' },
  ]

  it('всю следующую неделю показывает главное из разбора', () => {
    expect(weekFocus(reviews, '2026-12-21')).toBe('Запустить подписку')
    expect(weekFocus(reviews, '2026-12-27')).toBe('Запустить подписку')
  })

  it('в саму неделю разбора — главное прошлого разбора', () => {
    expect(weekFocus(reviews, '2026-12-20')).toBe('старое')
    expect(weekFocus([], '2026-12-20')).toBeNull()
  })
})
