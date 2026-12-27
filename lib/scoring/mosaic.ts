import { addDaysToDate, isBefore, startOfIsoWeek, type IsoDate } from '@/lib/dates/day'
import { isMarked, type DayStatus } from '@/lib/scoring/day'

/**
 * Привычка по дням: мозаика «столбик — неделя» и доля выполненного. Чистые
 * функции поверх уже свёрнутых статусов.
 */

export type MosaicCell = {
  date: IsoDate
  /** future — день ещё не наступил, before — привычки ещё не было. */
  mark: 'full' | 'min' | 'rest' | 'missed' | 'none' | 'future' | 'before'
}

/** Недели от старой к текущей, внутри — дни с понедельника. */
export function mosaicWeeks(input: {
  statuses: ReadonlyMap<string, DayStatus>
  taskId: string
  createdDate: IsoDate
  today: IsoDate
  weeks: number
}): MosaicCell[][] {
  const { statuses, taskId, createdDate, today, weeks } = input
  const firstMonday = addDaysToDate(startOfIsoWeek(today), -7 * (weeks - 1))

  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = addDaysToDate(firstMonday, week * 7 + day)
      if (isBefore(today, date)) return { date, mark: 'future' as const }
      const status = statuses.get(`${taskId} ${date}`)
      if (status !== undefined && status !== 'cleared') return { date, mark: status }
      return { date, mark: isBefore(date, createdDate) ? ('before' as const) : ('none' as const) }
    }),
  )
}

export type Completion = {
  full: number
  min: number
  rest: number
  /** Пропуски и дни без отметки. */
  missed: number
  /** Доля сделанного среди дней, когда от привычки чего-то ждали; null — таких дней нет. */
  percent: number | null
}

/**
 * Сколько раз сделано за период включительно. Отдых в знаменатель не входит:
 * он разрешён правилами. Сегодня без отметки не считается пропуском — день идёт.
 * Закрытый день без единой записи тоже: закрытие пишет пропуск каждой живой
 * привычке, значит, эта тогда лежала в архиве.
 */
export function completion(input: {
  statuses: ReadonlyMap<string, DayStatus>
  taskId: string
  createdDate: IsoDate
  from: IsoDate
  to: IsoDate
  today: IsoDate
  /** По какой день сайт уже закрыл дни (last_processed_date). */
  closedThrough?: IsoDate | null
}): Completion {
  const { statuses, taskId, createdDate, from, to, today } = input
  const result = { full: 0, min: 0, rest: 0, missed: 0 }
  const last = isBefore(today, to) ? today : to
  const first = isBefore(from, createdDate) ? createdDate : from

  for (let date = first; !isBefore(last, date); date = addDaysToDate(date, 1)) {
    const status = statuses.get(`${taskId} ${date}`)
    if (status === undefined && input.closedThrough && date <= input.closedThrough) continue
    if (status === 'full') result.full += 1
    else if (status === 'min') result.min += 1
    else if (status === 'rest') result.rest += 1
    else if (date !== today || (status !== undefined && status !== 'cleared' && !isMarked(status))) result.missed += 1
  }

  const due = result.full + result.min + result.missed
  return { ...result, percent: due === 0 ? null : Math.round(((result.full + result.min) / due) * 100) }
}
