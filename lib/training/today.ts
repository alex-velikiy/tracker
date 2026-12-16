import { addDaysToDate, startOfIsoWeek, type IsoDate } from '@/lib/dates/day'
import type { WorkoutDay, WorkoutExercise, WorkoutSet } from '@/lib/types/domain'

/**
 * Что показать на странице «Спорт» и на главной: тренировка дня, подходы,
 * прошлый результат и неделя целиком. Чистые функции, «сегодня» передаётся
 * аргументом.
 */

/** 1 — понедельник … 7 — воскресенье. Дата якорится на полночь UTC, как в lib/dates. */
export function isoWeekday(date: IsoDate): number {
  const [year, month, day] = date.split('-').map(Number)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return weekday === 0 ? 7 : weekday
}

export type Workout = {
  day: WorkoutDay
  exercises: WorkoutExercise[]
}

/** Тренировка действующей программы на эту дату; null — день отдыха. */
export function workoutFor(
  date: IsoDate,
  days: readonly WorkoutDay[],
  exercises: readonly WorkoutExercise[],
): Workout | null {
  const weekday = isoWeekday(date)
  const day = days.find((entry) => entry.archivedAt === null && entry.weekday === weekday)
  if (!day) return null

  return {
    day,
    exercises: exercises
      .filter((exercise) => exercise.dayId === day.id && exercise.archivedAt === null)
      .sort((a, b) => a.sortOrder - b.sortOrder),
  }
}

export type SetCell = { setNo: number; value: number | null; done: boolean }

/** Подходы упражнения за день, по порядку; не начатые — пустые. */
export function setCells(
  exercise: WorkoutExercise,
  sets: readonly WorkoutSet[],
  date: IsoDate,
): SetCell[] {
  return Array.from({ length: exercise.sets }, (_, index) => {
    const setNo = index + 1
    const found = sets.find(
      (entry) => entry.exerciseId === exercise.id && entry.date === date && entry.setNo === setNo,
    )
    return { setNo, value: found?.value ?? null, done: found?.done ?? false }
  })
}

export function workoutProgress(
  workout: Workout | null,
  sets: readonly WorkoutSet[],
  date: IsoDate,
): { done: number; total: number } {
  if (!workout) return { done: 0, total: 0 }
  let done = 0
  let total = 0
  for (const exercise of workout.exercises) {
    for (const cell of setCells(exercise, sets, date)) {
      total += 1
      if (cell.done) done += 1
    }
  }
  return { done, total }
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replaceAll('ё', 'е')
}

/**
 * Прошлый результат в этом упражнении: последний день до `before`, когда
 * хоть один подход отмечен. Ищется по названию, а не по id: после правки
 * программы упражнение получает новый id, а прогресс в нём тот же.
 */
export function lastResult(
  exercise: WorkoutExercise,
  allExercises: readonly WorkoutExercise[],
  sets: readonly WorkoutSet[],
  before: IsoDate,
): { date: IsoDate; values: (number | null)[] } | null {
  const name = normalizeName(exercise.name)
  const ids = new Set(
    allExercises.filter((entry) => normalizeName(entry.name) === name).map((entry) => entry.id),
  )
  ids.add(exercise.id)

  const relevant = sets.filter(
    (entry) => ids.has(entry.exerciseId) && entry.date < before && (entry.done || entry.value !== null),
  )
  if (relevant.length === 0) return null

  const date = relevant.reduce((latest, entry) => (entry.date > latest ? entry.date : latest), '')
  // В один день одно упражнение может встретиться дважды — берём один id
  const firstId = relevant.find((entry) => entry.date === date)?.exerciseId
  const values = relevant
    .filter((entry) => entry.date === date && entry.exerciseId === firstId)
    .sort((a, b) => a.setNo - b.setNo)
    .map((entry) => entry.value)

  return { date, values }
}

export type WeekDayState = 'done' | 'partial' | 'missed' | 'today' | 'upcoming' | 'rest'

export type WeekDaySummary = {
  date: IsoDate
  weekday: number
  title: string | null
  state: WeekDayState
}

/**
 * Неделя с понедельника: что по программе и как прошло. Прошедшая
 * тренировка без единой галочки — «missed», это просто факт для обзора,
 * штрафов и XP за тренировки нет.
 */
export function weekSummary(
  today: IsoDate,
  days: readonly WorkoutDay[],
  exercises: readonly WorkoutExercise[],
  sets: readonly WorkoutSet[],
): WeekDaySummary[] {
  const monday = startOfIsoWeek(today)
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDaysToDate(monday, index)
    const workout = workoutFor(date, days, exercises)
    if (!workout) return { date, weekday: index + 1, title: null, state: 'rest' as const }
    // «Вс — отдых» без упражнений — тоже отдых, просто с подписью
    if (workout.exercises.length === 0) {
      return { date, weekday: index + 1, title: workout.day.title, state: 'rest' as const }
    }

    const progress = workoutProgress(workout, sets, date)
    let state: WeekDayState
    if (progress.total > 0 && progress.done === progress.total) state = 'done'
    else if (progress.done > 0) state = 'partial'
    else if (date === today) state = 'today'
    else if (date < today) state = 'missed'
    else state = 'upcoming'

    return { date, weekday: index + 1, title: workout.day.title, state }
  })
}
