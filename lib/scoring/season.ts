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
  levelGrowthPercent: number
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
      progress: sphereProgress({
        rawXp: rawBySphere.get(sphere.id) ?? 0,
        hpFloor: sphere.hpFloor,
        xpPerLevel: sphere.xpPerLevel,
        levelGrowthPercent: sphere.levelGrowthPercent,
      }),
    })),
    activeDays: activeDates.size,
    fullCount,
    minCount,
    missedCount,
    restCount,
  }
}

export type AllTimeSphereRow = {
  sphereId: string
  name: string
  color: string
  /** XP этой сферы в каждом сезоне, ключ — id сезона. */
  bySeason: Map<string, number>
  total: number
}

export type AllTimeTotals = {
  spheres: AllTimeSphereRow[]
  /** Итог каждого сезона по всем сферам. */
  bySeason: Map<string, number>
  total: number
}

/**
 * Сводка за все сезоны, включая завершённые.
 *
 * XP обнуляется на границе сезона, и без такой таблицы весь прошлый прогресс
 * исчезал бы из виду — оставаясь в журнале, но нигде не показанный.
 *
 * Берутся отображаемые значения сезонов, то есть уже с учётом пола: цифры
 * должны сходиться с карточками сезонов, а не расходиться с ними на величину
 * обрезки.
 */
export function allTimeTotals(input: {
  seasonIds: readonly string[]
  summaryBySeason: ReadonlyMap<string, SeasonSummary>
}): AllTimeTotals {
  const { seasonIds, summaryBySeason } = input

  const rows = new Map<string, AllTimeSphereRow>()
  const bySeason = new Map<string, number>()

  for (const seasonId of seasonIds) {
    const summary = summaryBySeason.get(seasonId)
    if (!summary) continue

    let seasonTotal = 0

    for (const result of summary.spheres) {
      const xp = result.progress.displayXp
      seasonTotal += xp

      const row = rows.get(result.sphereId) ?? {
        sphereId: result.sphereId,
        name: result.name,
        color: result.color,
        bySeason: new Map<string, number>(),
        total: 0,
      }

      row.bySeason.set(seasonId, (row.bySeason.get(seasonId) ?? 0) + xp)
      row.total += xp
      rows.set(result.sphereId, row)
    }

    bySeason.set(seasonId, seasonTotal)
  }

  const spheres = [...rows.values()].sort((a, b) => b.total - a.total)

  return {
    spheres,
    bySeason,
    total: spheres.reduce((sum, row) => sum + row.total, 0),
  }
}
