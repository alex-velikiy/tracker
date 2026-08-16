import { addDaysToDate, isBefore, type IsoDate } from '@/lib/dates/day'
import { isMarked } from '@/lib/scoring/day'
import { finalDayStatuses } from '@/lib/scoring/streak'
import { sphereProgress, type SphereProgress } from '@/lib/scoring/xp'
import type { Entry } from '@/lib/types/domain'

/**
 * Сезоны (CLAUDE.md, раздел 3.4).
 *
 * XP не копится бесконечно: в конце сезона результаты архивируются, счётчики
 * обнуляются. Бесконечная шкала обесценивает и рекорд, и провал.
 */

export type SeasonBounds = {
  startDate: IsoDate
  /** Последний день сезона включительно. */
  endDate: IsoDate
  totalDays: number
  /** Какой это день сезона, начиная с 1. Может выйти за totalDays. */
  dayNumber: number
  /** Запланированный срок вышел — пора подводить итоги. */
  isOver: boolean
  /** Сколько дней осталось; 0, если срок вышел. */
  daysLeft: number
}

export function seasonBounds(input: {
  startDate: IsoDate
  lengthDays: number
  today: IsoDate
}): SeasonBounds {
  const { startDate, lengthDays, today } = input
  const endDate = addDaysToDate(startDate, lengthDays - 1)

  // Считаем по календарю, а не вычитанием строк: месяцы разной длины.
  let dayNumber = 1
  let cursor = startDate
  while (isBefore(cursor, today) && dayNumber <= lengthDays * 2 + 1) {
    cursor = addDaysToDate(cursor, 1)
    dayNumber += 1
  }

  // Сегодня раньше старта — сезон ещё не начался
  if (isBefore(today, startDate)) dayNumber = 0

  const isOver = isBefore(endDate, today)

  return {
    startDate,
    endDate,
    totalDays: lengthDays,
    dayNumber,
    isOver,
    daysLeft: isOver ? 0 : Math.max(0, lengthDays - dayNumber + 1),
  }
}

export type SphereResult = {
  sphereId: string
  name: string
  color: string
  progress: SphereProgress
}

export type SeasonSummary = {
  /** Сумма по журналу без обрезки полом. */
  totalXp: number
  spheres: SphereResult[]
  /** Дней, в которые хоть что-то отмечено. */
  activeDays: number
  fullCount: number
  minCount: number
  missedCount: number
  restCount: number
}

export type SummarySphere = {
  id: string
  name: string
  color: string
  xpPerLevel: number
  hpFloor: number
}

/** Итоги сезона по его записям. */
export function summarizeSeason(input: {
  entries: readonly Entry[]
  spheres: readonly SummarySphere[]
}): SeasonSummary {
  const { entries, spheres } = input

  const rawBySphere = new Map<string, number>()

  // XP суммируется по всем записям: компенсации и корректировки — часть счёта.
  for (const entry of entries) {
    rawBySphere.set(
      entry.sphereId,
      (rawBySphere.get(entry.sphereId) ?? 0) + entry.xpDelta,
    )
  }

  // А дни считаются по финальным статусам, иначе переотметка задвоила бы день.
  const activeDates = new Set<string>()
  let fullCount = 0
  let minCount = 0
  let missedCount = 0
  let restCount = 0

  for (const day of finalDayStatuses(entries)) {
    if (day.status === 'full') fullCount += 1
    if (day.status === 'min') minCount += 1
    if (day.status === 'missed') missedCount += 1
    if (day.status === 'rest') restCount += 1

    if (isMarked(day.status)) activeDates.add(day.date)
  }

  return {
    totalXp: entries.reduce((total, entry) => total + entry.xpDelta, 0),
    spheres: spheres.map((sphere) => ({
      sphereId: sphere.id,
      name: sphere.name,
      color: sphere.color,
      progress: sphereProgress(
        rawBySphere.get(sphere.id) ?? 0,
        sphere.xpPerLevel,
        sphere.hpFloor,
      ),
    })),
    activeDays: activeDates.size,
    fullCount,
    minCount,
    missedCount,
    restCount,
  }
}
