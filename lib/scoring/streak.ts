import { addDaysToDate, isBefore, startOfIsoWeek, type IsoDate } from '@/lib/dates/day'
import type { DayStatus } from '@/lib/scoring/day'
import type { Entry, EntryStatus } from '@/lib/types/domain'

/**
 * Серии и остаток rest-дней (CLAUDE.md, раздел 5).
 *
 * Серия не хранится отдельным полем — выводится из журнала. Подряд идущие дни
 * со статусом full, min или rest продолжают её, missed обнуляет.
 */

const DAY_STATUSES: readonly EntryStatus[] = [
  'full',
  'min',
  'missed',
  'rest',
  'cleared',
]

/** Статусы, продолжающие серию. rest здесь намеренно: он для того и нужен. */
const CONTINUES_STREAK: readonly DayStatus[] = ['full', 'min', 'rest']

/**
 * Насколько глубоко заглядываем назад. Серия длиннее года — приятная, но
 * маловероятная проблема; ограничение защищает от прохода по всей истории.
 */
const MAX_LOOKBACK_DAYS = 400

export type FinalDayStatus = {
  taskId: string
  date: IsoDate
  status: DayStatus
}

/**
 * Финальный статус каждой пары (задача, день).
 *
 * Журнал append-only: за один день по одной задаче может лежать несколько
 * записей. Считать по ним напрямую нельзя — переотметка задвоила бы день и в
 * серии, и в итогах сезона.
 */
export function finalDayStatuses(entries: readonly Entry[]): FinalDayStatus[] {
  const latest = new Map<string, FinalDayStatus>()
  const ordered = [...entries].sort((a, b) => a.createdAt.localeCompare(b.createdAt))

  for (const entry of ordered) {
    if (entry.taskId === null) continue
    if (!DAY_STATUSES.includes(entry.status)) continue

    latest.set(`${entry.taskId} ${entry.date}`, {
      taskId: entry.taskId,
      date: entry.date,
      status: entry.status as DayStatus,
    })
  }

  return [...latest.values()]
}

/** Тот же результат, но ключом для быстрого поиска по (задача, день). */
export function statusByTaskAndDate(
  entries: readonly Entry[],
): Map<string, DayStatus> {
  return new Map(
    finalDayStatuses(entries).map((item) => [
      `${item.taskId} ${item.date}`,
      item.status,
    ]),
  )
}

/**
 * Длина текущей серии задачи в днях.
 *
 * Сегодняшний день особенный: он ещё не закрыт, и его отсутствие в журнале не
 * должно рвать серию. Иначе каждое утро пользователь видел бы обнулённый
 * счётчик и терял ровно ту мотивацию, ради которой серия и заведена.
 */
export function currentStreak(input: {
  statuses: Map<string, DayStatus>
  taskId: string
  today: IsoDate
  createdDate: IsoDate
}): number {
  const { statuses, taskId, today, createdDate } = input

  let streak = 0
  let cursor = today

  for (let step = 0; step < MAX_LOOKBACK_DAYS; step += 1) {
    if (isBefore(cursor, createdDate)) break

    const status = statuses.get(`${taskId} ${cursor}`)

    if (status !== undefined && CONTINUES_STREAK.includes(status)) {
      streak += 1
      cursor = addDaysToDate(cursor, -1)
      continue
    }

    // Сегодня без отметки — день просто не прожит до конца, серия цела.
    // Снятая отметка здесь же: это «ещё не отмечено», а не «пропустил».
    if (cursor === today) {
      cursor = addDaysToDate(cursor, -1)
      continue
    }

    break
  }

  return streak
}

/** Остаток rest-дней на текущей неделе — «осталось 1 из 2». */
export function restDaysLeft(input: {
  entries: readonly Entry[]
  taskId: string
  restDaysPerWeek: number
  today: IsoDate
}): { limit: number; used: number; left: number } {
  const { entries, taskId, restDaysPerWeek, today } = input
  const weekStart = startOfIsoWeek(today)
  const weekEnd = addDaysToDate(weekStart, 6)

  const used = entries.filter(
    (entry) =>
      entry.taskId === taskId &&
      entry.status === 'rest' &&
      !isBefore(entry.date, weekStart) &&
      !isBefore(weekEnd, entry.date),
  ).length

  return {
    limit: restDaysPerWeek,
    used,
    left: Math.max(0, restDaysPerWeek - used),
  }
}
