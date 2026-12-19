import { addDaysToDate, startOfIsoWeek, type IsoDate } from '@/lib/dates/day'
import { finalDayStatuses } from '@/lib/scoring/streak'
import { isoWeekday, weekSummary } from '@/lib/training/today'
import type {
  Entry,
  PlanItem,
  WorkoutDay,
  WorkoutExercise,
  WorkoutSet,
} from '@/lib/types/domain'

/**
 * Разбор недели: какую неделю разбираем и что в ней было. Чистые функции —
 * данные приходят аргументами.
 */

/**
 * Разбираем текущую неделю, но в понедельник и вторник — прошлую: разбор
 * часто откладывается, а неделя к этому времени уже началась.
 */
export function reviewWeekStart(today: IsoDate): IsoDate {
  const monday = startOfIsoWeek(today)
  return isoWeekday(today) <= 2 ? addDaysToDate(monday, -7) : monday
}

export type WeekReviewSummary = {
  habits: { done: number; min: number; missed: number; rest: number }
  plan: { done: number; total: number }
  workouts: { done: number; partial: number; planned: number }
  weight: { first: number; last: number } | null
}

export function summarizeWeek(input: {
  weekStart: IsoDate
  today: IsoDate
  entries: readonly Entry[]
  dailyTaskIds: ReadonlySet<string>
  planItems: readonly PlanItem[]
  program: { days: readonly WorkoutDay[]; exercises: readonly WorkoutExercise[] }
  workoutSets: readonly WorkoutSet[]
  weightValues: readonly { date: IsoDate; value: number }[]
}): WeekReviewSummary {
  const { weekStart, today } = input
  const weekEnd = addDaysToDate(weekStart, 6)
  const inWeek = (date: IsoDate) => date >= weekStart && date <= weekEnd

  const habits = { done: 0, min: 0, missed: 0, rest: 0 }
  for (const item of finalDayStatuses(input.entries)) {
    if (!inWeek(item.date) || !input.dailyTaskIds.has(item.taskId)) continue
    if (item.status === 'full') habits.done += 1
    else if (item.status === 'min') habits.min += 1
    else if (item.status === 'missed') habits.missed += 1
    else if (item.status === 'rest') habits.rest += 1
  }

  const planned = input.planItems.filter(
    (item) =>
      item.archivedAt === null &&
      (item.scope === 'week' ? item.date === weekStart : inWeek(item.date)),
  )
  const plan = {
    done: planned.filter((item) => item.doneOn !== null && item.doneOn <= weekEnd).length,
    total: planned.length,
  }

  // Состояния дней считаем так, будто «сегодня» — последний прожитый день недели.
  const asOf = today < weekEnd ? today : weekEnd
  const days = weekSummary(asOf, input.program.days, input.program.exercises, input.workoutSets)
  const workouts = {
    done: days.filter((day) => day.state === 'done').length,
    partial: days.filter((day) => day.state === 'partial').length,
    planned: days.filter((day) => day.state !== 'rest').length,
  }

  const weights = input.weightValues
    .filter((value) => inWeek(value.date))
    .sort((a, b) => a.date.localeCompare(b.date))
  const weight =
    weights.length > 0 ? { first: weights[0].value, last: weights[weights.length - 1].value } : null

  return { habits, plan, workouts, weight }
}

/** Шаги на неделю из текста: строка — шаг, маркеры списка убираются, без повторов. */
export function parseSteps(text: string): string[] {
  const seen = new Set<string>()
  const steps: string[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').trim()
    if (line === '') continue
    const key = line.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ')
    if (seen.has(key)) continue
    seen.add(key)
    steps.push(line)
  }
  return steps
}

/**
 * Напоминание о разборе на главной: в воскресенье — про эту неделю, в
 * понедельник и вторник — про прошлую, если её ещё не разобрали. Сделанный
 * разбор не напоминается.
 */
export function reviewReminder(
  reviews: readonly { weekStart: IsoDate }[],
  today: IsoDate,
): 'this-week' | 'last-week' | null {
  const weekday = isoWeekday(today)
  if (weekday !== 7 && weekday > 2) return null
  const weekStart = reviewWeekStart(today)
  if (reviews.some((review) => review.weekStart === weekStart)) return null
  return weekday === 7 ? 'this-week' : 'last-week'
}

/** «Главное на неделе» из разбора прошлой недели — его показываем всю текущую неделю. */
export function weekFocus(
  reviews: readonly { weekStart: IsoDate; focus: string | null }[],
  today: IsoDate,
): string | null {
  const previous = addDaysToDate(startOfIsoWeek(today), -7)
  return reviews.find((review) => review.weekStart === previous)?.focus ?? null
}
