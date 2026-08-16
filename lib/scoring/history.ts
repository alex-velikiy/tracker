import { addDaysToDate, isBefore, type IsoDate } from '@/lib/dates/day'
import type { Entry } from '@/lib/types/domain'

/**
 * Данные для экрана истории: динамика XP по сферам и журнал по дням.
 * Чистые функции, ничего не читают из БД.
 */

export type SeriesPoint = {
  date: IsoDate
  /** Накопленный XP по каждой сфере, уже с учётом пола. */
  values: Record<string, number>
}

export type HistorySphere = {
  id: string
  hpFloor: number
}

/**
 * Накопленный XP по дням.
 *
 * Точка отсчёта берётся из записей до начала окна: иначе график за последние
 * 30 дней начинался бы с нуля и показывал не тот уровень, что на дашборде.
 *
 * Пол применяется к каждой точке, как и на дашборде: журнал остаётся честным,
 * а линия не проваливается в минус на сотни.
 */
export function buildXpSeries(input: {
  entries: readonly Entry[]
  spheres: readonly HistorySphere[]
  fromDate: IsoDate
  toDate: IsoDate
}): SeriesPoint[] {
  const { entries, spheres, fromDate, toDate } = input

  const running = new Map<string, number>()
  for (const sphere of spheres) running.set(sphere.id, 0)

  const deltasByDate = new Map<string, Map<string, number>>()

  for (const entry of entries) {
    if (!running.has(entry.sphereId)) continue

    if (isBefore(entry.date, fromDate)) {
      // до окна — уходит в стартовое значение
      running.set(entry.sphereId, (running.get(entry.sphereId) ?? 0) + entry.xpDelta)
      continue
    }

    if (isBefore(toDate, entry.date)) continue

    const day = deltasByDate.get(entry.date) ?? new Map<string, number>()
    day.set(entry.sphereId, (day.get(entry.sphereId) ?? 0) + entry.xpDelta)
    deltasByDate.set(entry.date, day)
  }

  const points: SeriesPoint[] = []

  for (let date = fromDate; !isBefore(toDate, date); date = addDaysToDate(date, 1)) {
    const dayDeltas = deltasByDate.get(date)

    if (dayDeltas) {
      for (const [sphereId, delta] of dayDeltas) {
        running.set(sphereId, (running.get(sphereId) ?? 0) + delta)
      }
    }

    const values: Record<string, number> = {}
    for (const sphere of spheres) {
      values[sphere.id] = Math.max(running.get(sphere.id) ?? 0, sphere.hpFloor)
    }

    points.push({ date, values })
  }

  return points
}

export type DayGroup = {
  date: IsoDate
  entries: Entry[]
  xpTotal: number
}

/** Журнал по дням, свежие сверху. Внутри дня — в порядке появления. */
export function groupEntriesByDay(entries: readonly Entry[]): DayGroup[] {
  const byDate = new Map<string, Entry[]>()

  for (const entry of entries) {
    const list = byDate.get(entry.date)
    if (list) list.push(entry)
    else byDate.set(entry.date, [entry])
  }

  return [...byDate.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, dayEntries]) => {
      const ordered = [...dayEntries].sort((a, b) =>
        a.createdAt.localeCompare(b.createdAt),
      )

      return {
        date,
        entries: ordered,
        xpTotal: ordered.reduce((total, entry) => total + entry.xpDelta, 0),
      }
    })
}
