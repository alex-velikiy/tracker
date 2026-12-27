import { addDaysToDate, daysBetween, isBefore, startOfIsoWeek, type IsoDate } from '@/lib/dates/day'
import type { DayStatus } from '@/lib/scoring/day'
import { EVENT_UNDO_NOTE } from '@/lib/scoring/events'
import { completion } from '@/lib/scoring/mosaic'
import { statusByTaskAndDate, streakInfo } from '@/lib/scoring/streak'
import { WEEKDAY_SHORT } from '@/lib/training/program'
import { isoWeekday } from '@/lib/training/today'
import type { Entry, Metric, MetricValue, PlanItem, Task } from '@/lib/types/domain'

/**
 * Период в цифрах для разбора в чате: что шло, что нет и как было до этого.
 * Только факты и сравнение с таким же прошлым периодом, выводы делает Claude.
 * Чистые функции: журнал и «сегодня» приходят аргументами.
 */

export type Period = { from: IsoDate; to: IsoDate; days: number }

export const MAX_PERIOD_DAYS = 370
/** До этого срока — каждый день отдельно, дальше — по неделям. */
const DAILY_DETAIL_DAYS = 31

export function periodOf(input: { from?: IsoDate; to?: IsoDate; today: IsoDate }): Period {
  const to = input.to === undefined || isBefore(input.today, input.to) ? input.today : input.to
  const from = input.from ?? addDaysToDate(to, -6)
  return { from, to, days: daysBetween(from, to) + 1 }
}

/** Столько же дней сразу перед периодом. */
export function previousPeriod(period: Period): Period {
  return { from: addDaysToDate(period.from, -period.days), to: addDaysToDate(period.from, -1), days: period.days }
}

function eachDay(from: IsoDate, to: IsoDate): IsoDate[] {
  const days: IsoDate[] = []
  for (let date = from; !isBefore(to, date); date = addDaysToDate(date, 1)) days.push(date)
  return days
}

function percentOf(done: number, due: number): number | null {
  return due === 0 ? null : Math.round((done / due) * 100)
}

const round = (value: number) => Math.round(value * 100) / 100
const inside = (date: IsoDate, period: Period) => date >= period.from && date <= period.to

/**
 * Сколько дней подряд привычка не сделана, считая назад от вчера. Незакрытый день
 * тоже пропуск: человек мог давно не открывать сайт. Отдых серию не рвёт.
 */
function missedInRow(
  statuses: ReadonlyMap<string, DayStatus>,
  task: Task,
  today: IsoDate,
  closedThrough: IsoDate | null | undefined,
): number {
  let missed = 0
  for (let date = addDaysToDate(today, -1); !isBefore(date, task.createdDate); date = addDaysToDate(date, -1)) {
    const status = statuses.get(`${task.id} ${date}`)
    if (status === 'full' || status === 'min') break
    // в архиве привычку не ждали
    if (status === undefined && closedThrough && date <= closedThrough) continue
    if (status !== 'rest') missed += 1
  }
  return missed
}

type Counts = { done: number; due: number }

export function habitReport(input: {
  entries: readonly Entry[]
  tasks: readonly Task[]
  sphereNames: ReadonlyMap<string, string>
  period: Period
  today: IsoDate
  closedThrough?: IsoDate | null
}) {
  const { entries, tasks, sphereNames, period, today, closedThrough } = input
  const statuses = statusByTaskAndDate(entries)
  const before = previousPeriod(period)

  // Архивная привычка считается до дня, когда её убрали.
  const lastDay = (task: Task, to: IsoDate): IsoDate => {
    if (task.archivedAt === null) return to
    const archived = addDaysToDate(task.archivedAt.slice(0, 10), -1)
    return isBefore(archived, to) ? archived : to
  }
  const count = (task: Task, from: IsoDate, to: IsoDate) =>
    completion({ statuses, taskId: task.id, createdDate: task.createdDate, from, to: lastDay(task, to), today, closedThrough })

  const totals = { now: { done: 0, due: 0 }, before: { done: 0, due: 0 } }
  const add = (target: Counts, part: { full: number; min: number; missed: number }) => {
    target.done += part.full + part.min
    target.due += part.full + part.min + part.missed
  }

  const habits = tasks
    .filter((task) => task.kind === 'daily')
    .flatMap((task) => {
      const now = count(task, period.from, period.to)
      const past = count(task, before.from, before.to)
      add(totals.now, now)
      add(totals.before, past)
      if (task.archivedAt !== null && now.full + now.min + now.rest + now.missed === 0) return []
      const { streak } = streakInfo({ statuses, taskId: task.id, today, createdDate: task.createdDate })
      return [
        {
          title: task.title,
          sphere: sphereNames.get(task.sphereId),
          archived: task.archivedAt !== null ? true : undefined,
          ...now,
          previousPercent: past.percent,
          streakNow: task.archivedAt === null ? streak : undefined,
          missedInRowNow: task.archivedAt === null ? missedInRow(statuses, task, today, closedThrough) : undefined,
        },
      ]
    })

  const daily = tasks.filter((task) => task.kind === 'daily')
  const dayCounts = eachDay(period.from, period.to).map((date) => {
    const counts: Counts = { done: 0, due: 0 }
    for (const task of daily) add(counts, count(task, date, date))
    return { date, ...counts }
  })

  const byDay = period.days <= DAILY_DETAIL_DAYS
  const weekday = WEEKDAY_SHORT.map((name, index) => {
    const days = dayCounts.filter((day) => isoWeekday(day.date) === index + 1)
    return {
      day: name,
      percent: percentOf(
        days.reduce((sum, day) => sum + day.done, 0),
        days.reduce((sum, day) => sum + day.due, 0),
      ),
    }
  })

  return {
    percent: percentOf(totals.now.done, totals.now.due),
    previousPercent: percentOf(totals.before.done, totals.before.due),
    allDoneDays: dayCounts.filter((day) => day.due > 0 && day.done === day.due).length,
    emptyDays: dayCounts.filter((day) => day.due > 0 && day.done === 0).length,
    byWeekday: weekday,
    habits,
    days: byDay ? dayCounts.map((day) => dayDetail({ ...input, statuses, date: day.date, daily })) : undefined,
    weeks: byDay ? undefined : byWeeks(dayCounts, entries),
  }
}

function dayDetail(input: {
  entries: readonly Entry[]
  tasks: readonly Task[]
  statuses: ReadonlyMap<string, DayStatus>
  daily: readonly Task[]
  date: IsoDate
}) {
  const { entries, tasks, statuses, daily, date } = input
  const titles = (status: DayStatus) =>
    daily.filter((task) => statuses.get(`${task.id} ${date}`) === status).map((task) => task.title)
  const optional = (list: string[]) => (list.length > 0 ? list : undefined)
  return {
    date,
    weekday: WEEKDAY_SHORT[isoWeekday(date) - 1],
    done: titles('full'),
    min: optional(titles('min')),
    rest: optional(titles('rest')),
    events: optional(
      eventReport({ entries, tasks, period: { from: date, to: date, days: 1 } }).map((event) =>
        event.times > 1 ? `${event.title} ×${event.times}` : event.title,
      ),
    ),
    xp: xpSum(entries.filter((entry) => entry.date === date)),
  }
}

function byWeeks(days: readonly (Counts & { date: IsoDate })[], entries: readonly Entry[]) {
  const weeks = new Map<IsoDate, Counts & { from: IsoDate; to: IsoDate }>()
  for (const day of days) {
    const key = startOfIsoWeek(day.date)
    const week = weeks.get(key) ?? { from: day.date, to: day.date, done: 0, due: 0 }
    weeks.set(key, { from: week.from, to: day.date, done: week.done + day.done, due: week.due + day.due })
  }
  return [...weeks.values()].map((week) => ({
    from: week.from,
    to: week.to,
    percent: percentOf(week.done, week.due),
    xp: xpSum(entries.filter((entry) => entry.date >= week.from && entry.date <= week.to)),
  }))
}

function xpSum(entries: readonly Entry[]): number {
  return entries.reduce((sum, entry) => sum + entry.xpDelta, 0)
}

export function xpReport(input: {
  entries: readonly Entry[]
  sphereNames: ReadonlyMap<string, string>
  period: Period
}) {
  const now = input.entries.filter((entry) => inside(entry.date, input.period))
  const before = input.entries.filter((entry) => inside(entry.date, previousPeriod(input.period)))
  return {
    total: xpSum(now),
    previousTotal: xpSum(before),
    bySphere: [...input.sphereNames].flatMap(([id, name]) => {
      const own = now.filter((entry) => entry.sphereId === id)
      return own.length > 0 ? [{ sphere: name, xp: xpSum(own) }] : []
    }),
  }
}

/** Разовые события за вычетом отменённых. */
export function eventReport(input: { entries: readonly Entry[]; tasks: readonly Task[]; period: Period }) {
  const times = (taskId: string, period: Period) =>
    input.entries.reduce((sum, entry) => {
      if (entry.taskId !== taskId || !inside(entry.date, period)) return sum
      if (entry.status === 'adhoc') return sum + 1
      return entry.status === 'adjustment' && entry.note === EVENT_UNDO_NOTE ? sum - 1 : sum
    }, 0)
  return input.tasks
    .filter((task) => task.kind === 'adhoc')
    .map((task) => ({
      title: task.title,
      times: times(task.id, input.period),
      previousTimes: times(task.id, previousPeriod(input.period)),
      xp: xpSum(input.entries.filter((entry) => entry.taskId === task.id && inside(entry.date, input.period))),
    }))
    .filter((event) => event.times > 0 || (input.period.days > 1 && event.previousTimes > 0))
}

export function metricReport(input: {
  metrics: readonly Metric[]
  values: readonly MetricValue[]
  period: Period
}) {
  const before = previousPeriod(input.period)
  const average = (values: readonly MetricValue[]) =>
    values.length === 0 ? null : round(values.reduce((sum, item) => sum + item.value, 0) / values.length)

  return input.metrics.flatMap((metric) => {
    const own = input.values
      .filter((value) => value.metricId === metric.id)
      .sort((a, b) => a.date.localeCompare(b.date))
    const now = own.filter((value) => inside(value.date, input.period))
    const first = now[0]
    const last = now.at(-1)
    if (!first || !last) return []
    const numbers = now.map((item) => item.value)
    return [
      {
        name: metric.name,
        unit: metric.unit || undefined,
        filledDays: now.length,
        first: { date: first.date, value: first.value },
        last: { date: last.date, value: last.value },
        change: round(last.value - first.value),
        average: average(now),
        previousAverage: average(own.filter((value) => inside(value.date, before))),
        min: Math.min(...numbers),
        max: Math.max(...numbers),
        target: metric.targetValue ?? undefined,
        targetDate: metric.targetDate ?? undefined,
        lowerIsBetter: metric.higherIsBetter ? undefined : true,
      },
    ]
  })
}

/** План за период: задачи по своей дате, шаги — если их неделя пересекает период. */
export function planReport(input: { items: readonly PlanItem[]; period: Period }) {
  const { period } = input
  const own = input.items.filter((item) => {
    if (item.archivedAt !== null) return false
    if (item.doneOn !== null && inside(item.doneOn, period)) return true
    return item.scope === 'day'
      ? inside(item.date, period)
      : item.date <= period.to && addDaysToDate(item.date, 6) >= period.from
  })
  const done = own.filter((item) => item.doneOn !== null && item.doneOn <= period.to)
  const open = own.filter((item) => !done.includes(item))
  const row = (item: PlanItem) => ({ title: item.title, date: item.date, step: item.scope === 'week' ? true : undefined })
  return {
    done: done.length,
    total: own.length,
    doneItems: done.slice(-40).map((item) => ({ ...row(item), doneOn: item.doneOn })),
    openItems: open.slice(-40).map(row),
  }
}
