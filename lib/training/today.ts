import { addDaysToDate, startOfIsoWeek, type IsoDate } from '@/lib/dates/day'
import { formatNumber } from '@/lib/format/number'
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

export type SetCell = { setNo: number; value: number | null; weight: number | null; done: boolean }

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
    return {
      setNo,
      value: found?.value ?? null,
      weight: found?.weight ?? null,
      done: found?.done ?? false,
    }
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
): {
  date: IsoDate
  setNos: number[]
  values: (number | null)[]
  weights: (number | null)[]
} | null {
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
  const daySets = relevant
    .filter((entry) => entry.date === date && entry.exerciseId === firstId)
    .sort((a, b) => a.setNo - b.setNo)

  return {
    date,
    setNos: daySets.map((entry) => entry.setNo),
    values: daySets.map((entry) => entry.value),
    weights: daySets.map((entry) => entry.weight),
  }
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

/**
 * Прошлый результат одной строкой: «7, 6, ✓», с одним весом на все подходы —
 * «10, 9, 8 · 16 кг», с разным — «10 по 16 кг, 9 по 18 кг».
 */
export function formatSetResults(
  values: readonly (number | null)[],
  weights: readonly (number | null)[],
): string {
  const reps = values.map((value) => (value === null ? '✓' : formatNumber(value)))
  const known = weights.filter((weight): weight is number => weight !== null)

  if (known.length === 0) return reps.join(', ')

  const same = known.length === weights.length && known.every((weight) => weight === known[0])
  if (same) return `${reps.join(', ')} · ${formatNumber(known[0])} кг`

  return reps
    .map((rep, index) => {
      const weight = weights[index] ?? null
      return weight === null ? rep : `${rep} по ${formatNumber(weight)} кг`
    })
    .join(', ')
}

/**
 * Подсказка для подхода из прошлого раза — по номеру подхода, а не по позиции:
 * если прошлый раз второй подход пропустили, третий не съезжает. Вес, если для
 * этого номера его нет, берём последний известный за тот день — гантели те же.
 */
export function lastHint(
  last: { setNos: readonly number[]; values: readonly (number | null)[]; weights: readonly (number | null)[] } | null,
  setNo: number,
): { value: number | null; weight: number | null } {
  if (last === null) return { value: null, weight: null }
  const index = last.setNos.indexOf(setNo)
  const value = index === -1 ? null : (last.values[index] ?? null)
  const own = index === -1 ? null : (last.weights[index] ?? null)
  const known = last.weights.filter((weight): weight is number => weight !== null)
  return { value, weight: own ?? known.at(-1) ?? null }
}
