import { addDaysToDate, daysBetween, type IsoDate } from '@/lib/dates/day'

/**
 * Сводка по показателю для обзора. Чистые функции: значения и «сегодня»
 * приходят аргументами, БД здесь нет (CLAUDE.md, раздел 9).
 */

export type MetricGoal = {
  startValue: number | null
  startDate: IsoDate | null
  targetValue: number | null
  targetDate: IsoDate | null
  higherIsBetter: boolean
}

export type DatedValue = { date: IsoDate; value: number }

/**
 * Вид цели:
 *   trend — значение к сроку (вес 80 кг к 30 июня);
 *   norm  — дневная норма без срока (2800 ккал в день);
 *   none  — просто наблюдение.
 */
export type GoalMode = 'trend' | 'norm' | 'none'

export function goalMode(goal: MetricGoal): GoalMode {
  if (goal.targetValue === null) return 'none'
  return goal.targetDate === null ? 'norm' : 'trend'
}

function sortByDate(values: readonly DatedValue[]): DatedValue[] {
  return [...values].sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * Точка старта траектории. Если старт не задан явно, берём первый замер: так
 * цель работает сразу, без лишнего поля в форме.
 */
export function startPoint(
  goal: MetricGoal,
  values: readonly DatedValue[],
): DatedValue | null {
  if (goal.startValue !== null && goal.startDate !== null) {
    return { date: goal.startDate, value: goal.startValue }
  }

  const first = sortByDate(values)[0]
  if (!first) return null

  return {
    date: goal.startDate ?? first.date,
    value: goal.startValue ?? first.value,
  }
}

/**
 * Где по плану должно быть значение в этот день. Для траектории — прямая от
 * старта к цели, для нормы — сама норма, без цели — null.
 */
export function planValueAt(
  goal: MetricGoal,
  start: DatedValue | null,
  date: IsoDate,
): number | null {
  const mode = goalMode(goal)
  if (mode === 'none' || goal.targetValue === null) return null
  if (mode === 'norm' || goal.targetDate === null) return goal.targetValue
  if (start === null) return null

  const total = daysBetween(start.date, goal.targetDate)
  if (total <= 0 || date >= goal.targetDate) return goal.targetValue
  if (date <= start.date) return start.value

  const passed = daysBetween(start.date, date)
  return start.value + ((goal.targetValue - start.value) * passed) / total
}

/** Последнее значение не позже даты. */
export function latestOnOrBefore(
  values: readonly DatedValue[],
  date: IsoDate,
): DatedValue | null {
  let latest: DatedValue | null = null
  for (const item of values) {
    if (item.date <= date && (latest === null || item.date > latest.date)) latest = item
  }
  return latest
}

export type MetricSummary = {
  mode: GoalMode
  latest: DatedValue | null
  /** Среднее за последние 7 дней (по дням, где есть значение). */
  average7: number | null
  /** Сколько из последних 7 дней заполнено. */
  filled7: number
  /** Изменение последнего значения относительно значения месяц назад. */
  change30: number | null
  /** Значение по плану на сегодня. */
  planToday: number | null
  /**
   * На сколько последнее значение (или среднее за неделю у нормы) лучше плана.
   * Положительное — впереди, отрицательное — позади. Знак уже учитывает, растёт
   * цель или снижается.
   */
  aheadBy: number | null
  /** Траектория: доля пути от старта к цели, 0–100. */
  progressPercent: number | null
  /** Траектория: сколько осталось до цели (в единицах показателя). */
  remaining: number | null
  /** Траектория: дней до срока. */
  daysLeft: number | null
  /** Норма: в скольких из последних 7 дней норма выполнена. */
  normHits7: number | null
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function summarizeMetric(input: {
  goal: MetricGoal
  values: readonly DatedValue[]
  today: IsoDate
}): MetricSummary {
  const { goal, today } = input
  const values = sortByDate(input.values.filter((item) => item.date <= today))
  const mode = goalMode(goal)

  const latest = latestOnOrBefore(values, today)
  const weekStart = addDaysToDate(today, -6)
  const week = values.filter((item) => item.date >= weekStart)
  const average7 =
    week.length > 0 ? week.reduce((sum, item) => sum + item.value, 0) / week.length : null

  const monthAgo = latestOnOrBefore(values, addDaysToDate(today, -30))
  const change30 = latest && monthAgo ? latest.value - monthAgo.value : null

  const start = startPoint(goal, values)
  const planToday = planValueAt(goal, start, today)

  const summary: MetricSummary = {
    mode,
    latest,
    average7,
    filled7: week.length,
    change30,
    planToday,
    aheadBy: null,
    progressPercent: null,
    remaining: null,
    daysLeft: null,
    normHits7: null,
  }

  if (mode === 'trend' && goal.targetValue !== null && goal.targetDate !== null) {
    summary.daysLeft = Math.max(0, daysBetween(today, goal.targetDate))

    if (latest && start) {
      const span = goal.targetValue - start.value
      // Направление видно из старта и цели; если они совпали, решает флаг.
      const up = span === 0 ? goal.higherIsBetter : span > 0

      summary.remaining = goal.targetValue - latest.value
      summary.progressPercent =
        span === 0 ? 100 : clamp(((latest.value - start.value) / span) * 100, 0, 100)
      if (planToday !== null) {
        summary.aheadBy = up ? latest.value - planToday : planToday - latest.value
      }
    }
  }

  if (mode === 'norm' && goal.targetValue !== null) {
    const target = goal.targetValue
    summary.normHits7 = week.filter((item) =>
      goal.higherIsBetter ? item.value >= target : item.value <= target,
    ).length
    if (average7 !== null) {
      summary.aheadBy = goal.higherIsBetter ? average7 - target : target - average7
    }
  }

  return summary
}

export type MetricPoint = {
  date: IsoDate
  value: number | null
  plan: number | null
}

/**
 * Ряд для графика: точка на каждый день окна. Где замера нет, value = null —
 * линия соединит соседние замеры, а пропуск не притворится нулём.
 */
export function buildMetricSeries(input: {
  goal: MetricGoal
  values: readonly DatedValue[]
  fromDate: IsoDate
  toDate: IsoDate
}): MetricPoint[] {
  const { goal, fromDate, toDate } = input
  if (fromDate > toDate) return []

  const byDate = new Map(input.values.map((item) => [item.date, item.value]))
  const start = startPoint(goal, input.values)
  const points: MetricPoint[] = []

  for (let date = fromDate; date <= toDate; date = addDaysToDate(date, 1)) {
    points.push({
      date,
      value: byDate.get(date) ?? null,
      plan: planValueAt(goal, start, date),
    })
  }

  return points
}

/**
 * Окно графика: с начала цели (или первого замера), но не дальше `maxDays`
 * назад. У траектории окно тянется до срока — видно, куда идёт линия плана.
 */
export function chartWindow(input: {
  goal: MetricGoal
  values: readonly DatedValue[]
  today: IsoDate
  maxDays: number
}): { fromDate: IsoDate; toDate: IsoDate } {
  const { goal, today, maxDays } = input
  const earliest = addDaysToDate(today, -(maxDays - 1))
  const start = startPoint(goal, input.values)
  const naturalStart = start ? start.date : addDaysToDate(today, -29)
  const fromDate = naturalStart < earliest ? earliest : naturalStart

  const toDate =
    goalMode(goal) === 'trend' && goal.targetDate !== null && goal.targetDate > today
      ? goal.targetDate
      : today

  return { fromDate: fromDate > today ? today : fromDate, toDate }
}
