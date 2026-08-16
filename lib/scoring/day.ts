import type { Entry, EntryStatus } from '@/lib/types/domain'

/**
 * Состояние дня по задаче. null — день ещё не отмечен.
 *
 * Журнал append-only, поэтому по одной задаче за один день может лежать
 * несколько записей: первая отметка, компенсация и переотметка. Актуальным
 * считается последний статус дневного цикла — компенсации трогают только XP.
 */
export type DayStatus = Extract<EntryStatus, 'full' | 'min' | 'missed' | 'rest'>

const DAY_STATUSES: readonly EntryStatus[] = ['full', 'min', 'missed', 'rest']

function isDayStatus(status: EntryStatus): status is DayStatus {
  return DAY_STATUSES.includes(status)
}

/** Актуальный статус каждой задачи за указанный день. */
export function dayStatusByTask(
  entries: readonly Entry[],
  date: string,
): Map<string, DayStatus> {
  const statuses = new Map<string, DayStatus>()
  // created_at растёт вместе с порядком записей, поэтому последняя подходящая
  // запись побеждает — достаточно одного прохода по возрастанию.
  const ordered = [...entries].sort((a, b) => a.createdAt.localeCompare(b.createdAt))

  for (const entry of ordered) {
    if (entry.date !== date) continue
    if (entry.taskId === null) continue
    if (!isDayStatus(entry.status)) continue

    statuses.set(entry.taskId, entry.status)
  }

  return statuses
}

/** Сколько раз разовое событие отмечено за день — нужно для дневного капа. */
export function adhocCountByTask(
  entries: readonly Entry[],
  date: string,
): Map<string, number> {
  const counts = new Map<string, number>()

  for (const entry of entries) {
    if (entry.date !== date) continue
    if (entry.taskId === null) continue
    if (entry.status !== 'adhoc') continue

    counts.set(entry.taskId, (counts.get(entry.taskId) ?? 0) + 1)
  }

  return counts
}

/** XP, набранные за день, — строка «сегодня» на дашборде. */
export function xpForDate(entries: readonly Entry[], date: string): number {
  return entries
    .filter((entry) => entry.date === date)
    .reduce((total, entry) => total + entry.xpDelta, 0)
}
