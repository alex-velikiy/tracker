import { addDaysToDate, startOfIsoWeek, type IsoDate } from '@/lib/dates/day'
import type { PlanItem } from '@/lib/types/domain'

/**
 * Что показать из плана. Чистые функции: пункты и «сегодня» приходят
 * аргументами, БД здесь нет (CLAUDE.md, раздел 9).
 *
 * Главное правило: невыполненное не сгорает. Задача со вчера сама переезжает
 * на сегодня, шаг с прошлой недели — на эту. Штрафа нет — система должна
 * пережить плохую неделю (раздел 1), а гора «просроченного» её не переживёт,
 * поэтому перенесённое показано спокойно, с датой, откуда оно пришло.
 */

export type PlanRow = {
  item: PlanItem
  /** Откуда переехал невыполненный пункт; null — он и был на этот день или неделю. */
  carriedFrom: IsoDate | null
}

function isLive(item: PlanItem): boolean {
  return item.archivedAt === null
}

/**
 * Попадает ли пункт в период, начинающийся в `periodStart`.
 *
 * Свой период — всегда. Более ранний — если пункт не сделан или сделан уже в
 * этом периоде: тогда он остаётся на экране отмеченным и не исчезает из-под
 * пальца сразу после нажатия.
 */
function belongsTo(item: PlanItem, periodStart: IsoDate, periodDate: IsoDate): boolean {
  if (item.date === periodDate) return true
  if (item.date > periodDate) return false
  return item.doneOn === null || item.doneOn >= periodStart
}

/** Сначала несделанное, внутри — старшие вперёд: долг виден первым. */
function sortRows(rows: PlanRow[]): PlanRow[] {
  return rows.sort((a, b) => {
    const doneA = a.item.doneOn !== null ? 1 : 0
    const doneB = b.item.doneOn !== null ? 1 : 0
    if (doneA !== doneB) return doneA - doneB
    if (a.item.date !== b.item.date) return a.item.date.localeCompare(b.item.date)
    return a.item.createdAt.localeCompare(b.item.createdAt)
  })
}

/** Задачи на сегодня вместе с переехавшими из прошлых дней. */
export function todayRows(items: readonly PlanItem[], today: IsoDate): PlanRow[] {
  return sortRows(
    items
      .filter((item) => isLive(item) && item.scope === 'day' && belongsTo(item, today, today))
      .map((item) => ({ item, carriedFrom: item.date < today ? item.date : null })),
  )
}

/** Шаги текущей недели вместе с переехавшими с прошлых недель. */
export function weekRows(items: readonly PlanItem[], today: IsoDate): PlanRow[] {
  const monday = startOfIsoWeek(today)
  return sortRows(
    items
      .filter((item) => isLive(item) && item.scope === 'week' && belongsTo(item, monday, monday))
      .map((item) => ({ item, carriedFrom: item.date < monday ? item.date : null })),
  )
}

export type UpcomingDay = { date: IsoDate; items: PlanItem[] }

/** Задачи на следующие дни (без сегодняшнего), по дням. */
export function upcomingDays(
  items: readonly PlanItem[],
  today: IsoDate,
  days = 7,
): UpcomingDay[] {
  const last = addDaysToDate(today, days)
  const byDate = new Map<IsoDate, PlanItem[]>()

  for (const item of items) {
    if (!isLive(item) || item.scope !== 'day') continue
    if (item.date <= today || item.date > last) continue
    const list = byDate.get(item.date) ?? []
    list.push(item)
    byDate.set(item.date, list)
  }

  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => ({
      date,
      items: list.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    }))
}

/** Шаги, уже запланированные на следующую неделю. */
export function nextWeekItems(items: readonly PlanItem[], today: IsoDate): PlanItem[] {
  const nextMonday = addDaysToDate(startOfIsoWeek(today), 7)
  return items
    .filter((item) => isLive(item) && item.scope === 'week' && item.date === nextMonday)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

/** Сколько сделано из показанного. */
export function countDone(rows: readonly PlanRow[]): { done: number; total: number } {
  return {
    done: rows.filter((row) => row.item.doneOn !== null).length,
    total: rows.length,
  }
}

/**
 * Куда переносится пункт кнопкой «позже»: задача — на завтра, шаг — на
 * следующую неделю. Считается от сегодня, а не от старой даты: задача,
 * которая висит с прошлого вторника, должна оказаться завтра, а не в среде
 * прошлой недели.
 */
export function postponedDate(scope: PlanItem['scope'], today: IsoDate): IsoDate {
  return scope === 'day' ? addDaysToDate(today, 1) : addDaysToDate(startOfIsoWeek(today), 7)
}

/** Дата для нового шага недели: понедельник выбранной недели. */
export function weekStartFor(date: IsoDate): IsoDate {
  return startOfIsoWeek(date)
}
