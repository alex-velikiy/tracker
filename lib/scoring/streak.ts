import { addDaysToDate, isBefore, startOfIsoWeek, type IsoDate } from '@/lib/dates/day'
import type { DayStatus } from '@/lib/scoring/day'
import type { Entry, EntryStatus } from '@/lib/types/domain'

/**
 * Серии и остаток rest-дней (CLAUDE.md, раздел 5).
 *
 * Серия не хранится отдельным полем — выводится из журнала. Подряд идущие дни
 * со статусом full, min или rest продолжают её. Правило «не пропускай дважды»:
 * одиночный missed серию не рвёт (но и не добавляет день), два missed подряд —
 * обнуляют.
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
  return streakInfo(input).streak
}

export type StreakInfo = {
  /** Длина серии в днях; прощённый пропуск в неё не входит. */
  streak: number
  /** Сколько дней подряд пропущено, считая назад от вчера: 0, 1, 2… */
  missedInRow: number
}

/**
 * Серия и пропуски подряд. Пропуски подряд нужны экрану: после одного
 * пропуска сегодняшний день — тот самый, который нельзя пропустить.
 */
export function streakInfo(input: {
  statuses: Map<string, DayStatus>
  taskId: string
  today: IsoDate
  createdDate: IsoDate
}): StreakInfo {
  const { statuses, taskId, today, createdDate } = input
  const statusOn = (date: IsoDate) => statuses.get(`${taskId} ${date}`)

  let missedInRow = 0
  for (let cursor = addDaysToDate(today, -1); missedInRow < 30; cursor = addDaysToDate(cursor, -1)) {
    if (isBefore(cursor, createdDate) || statusOn(cursor) !== 'missed') break
    missedInRow += 1
  }

  let streak = 0
  let cursor = today

  for (let step = 0; step < MAX_LOOKBACK_DAYS; step += 1) {
    if (isBefore(cursor, createdDate)) break

    const status = statusOn(cursor)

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

    // Один пропуск прощается, если день перед ним продолжает серию.
    // Два пропуска подряд — серия закончилась.
    if (status === 'missed') {
      const before = addDaysToDate(cursor, -1)
      const previous = isBefore(before, createdDate) ? undefined : statusOn(before)
      if (previous !== undefined && CONTINUES_STREAK.includes(previous)) {
        cursor = before
        continue
      }
    }

    break
  }

  return { streak, missedInRow }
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

/**
 * «Идеальные дни»: все ежедневные привычки отмечены хотя бы на минимум
 * (rest-день тоже засчитывается). Привычка учитывается с даты создания.
 * Возвращает идеальные дни этой недели и серию идеальных дней подряд;
 * неотмеченное сегодня серию не рвёт — день ещё идёт.
 */
export function perfectDays(input: {
  statuses: Map<string, DayStatus>
  tasks: readonly { id: string; createdDate: IsoDate }[]
  today: IsoDate
}): { thisWeek: number; streak: number } {
  const { statuses, tasks, today } = input
  if (tasks.length === 0) return { thisWeek: 0, streak: 0 }

  const isPerfect = (date: IsoDate): boolean | null => {
    const due = tasks.filter((task) => !isBefore(date, task.createdDate))
    if (due.length === 0) return null
    return due.every((task) => {
      const status = statuses.get(`${task.id} ${date}`)
      return status !== undefined && CONTINUES_STREAK.includes(status)
    })
  }

  let thisWeek = 0
  for (let date = startOfIsoWeek(today); !isBefore(today, date); date = addDaysToDate(date, 1)) {
    if (isPerfect(date) === true) thisWeek += 1
  }

  let streak = 0
  for (let step = 0, date = today; step < MAX_LOOKBACK_DAYS; step += 1, date = addDaysToDate(date, -1)) {
    const perfect = isPerfect(date)
    if (perfect === true) streak += 1
    else if (date === today) continue
    else break
  }

  return { thisWeek, streak }
}
