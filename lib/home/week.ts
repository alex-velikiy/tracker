import { addDaysToDate, isBefore, startOfIsoWeek, type IsoDate } from '@/lib/dates/day'
import { isMarked, type DayStatus } from '@/lib/scoring/day'

/**
 * Неделя кружками и последние дни привычки. Чистые функции: журнал уже
 * свёрнут в статусы, «сегодня» приходит аргументом.
 */

type DailyTask = { id: string; createdDate: IsoDate }

export type WeekDay = {
  date: IsoDate
  /** 0 — понедельник … 6 — воскресенье. */
  weekday: number
  done: number
  total: number
  /** Доля сделанного, 0–100. */
  percent: number
  state: 'past' | 'today' | 'future'
}

/**
 * Дни текущей недели. Прощённый отдых в «сделано» не входит, но и из знаменателя
 * убирается: день, где всё сделано или отдых, — полный кружок.
 */
export function weekDays(input: {
  statuses: ReadonlyMap<string, DayStatus>
  tasks: readonly DailyTask[]
  today: IsoDate
}): WeekDay[] {
  const { statuses, tasks, today } = input
  const monday = startOfIsoWeek(today)

  return Array.from({ length: 7 }, (_, weekday) => {
    const date = addDaysToDate(monday, weekday)
    const due = tasks.filter(
      (task) => !isBefore(date, task.createdDate) && statuses.get(`${task.id} ${date}`) !== 'rest',
    )
    const done = due.filter((task) => isMarked(statuses.get(`${task.id} ${date}`))).length
    return {
      date,
      weekday,
      done,
      total: due.length,
      percent: due.length === 0 ? 0 : Math.round((done / due.length) * 100),
      state: date === today ? ('today' as const) : isBefore(date, today) ? ('past' as const) : ('future' as const),
    }
  })
}

export type DayMark = { date: IsoDate; mark: 'full' | 'min' | 'rest' | 'missed' | 'none' }

/** Последние `count` дней привычки по сегодня включительно, от старых к новым. */
export function recentMarks(input: {
  statuses: ReadonlyMap<string, DayStatus>
  taskId: string
  createdDate: IsoDate
  today: IsoDate
  count: number
}): DayMark[] {
  const { statuses, taskId, createdDate, today, count } = input
  return Array.from({ length: count }, (_, index) => {
    const date = addDaysToDate(today, index - count + 1)
    if (isBefore(date, createdDate)) return { date, mark: 'none' as const }
    const status = statuses.get(`${taskId} ${date}`)
    return { date, mark: status === undefined || status === 'cleared' ? ('none' as const) : status }
  })
}

/**
 * Одна строка о дне. Пустой день — не провал, поэтому ни «0 из 7», ни укора:
 * только с чего начать (CLAUDE.md, раздел 1).
 */
export function dayLine(done: number, total: number): string {
  if (total === 0) return 'Привычек пока нет'
  if (done === 0) return 'Начни с одной, хватит и минимума'
  if (done === total) return 'На сегодня всё'
  if (total - done === 1) return 'Осталась одна'
  return done * 2 >= total ? 'Больше половины позади' : 'Начало есть'
}
