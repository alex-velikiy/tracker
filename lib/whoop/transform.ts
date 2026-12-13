import { currentDate, type IsoDate } from '@/lib/dates/day'
import type { WhoopMetricKey } from '@/lib/whoop/catalog'

/**
 * Перевод записей WHOOP в значения показателей по дням. Чистые функции:
 * сеть и база — в sync.ts.
 *
 * День считается по календарю пользователя (его таймзона из настроек):
 * сон и восстановление относятся к дню, когда проснулся, нагрузка — к дню,
 * когда начался цикл WHOOP (обычно это тоже момент пробуждения).
 */

export type WhoopScoreState = 'SCORED' | 'PENDING_SCORE' | 'UNSCORABLE'

export type WhoopSleep = {
  id: string
  start: string
  end: string
  nap: boolean
  score_state: WhoopScoreState
  score?: {
    stage_summary?: {
      total_in_bed_time_milli?: number
      total_awake_time_milli?: number
      total_no_data_time_milli?: number
    }
  } | null
}

export type WhoopRecovery = {
  cycle_id: number
  sleep_id: string
  created_at: string
  score_state: WhoopScoreState
  score?: {
    recovery_score?: number
    resting_heart_rate?: number
    hrv_rmssd_milli?: number
  } | null
}

export type WhoopCycle = {
  id: number
  start: string
  end: string | null
  score_state: WhoopScoreState
  score?: { strain?: number } | null
}

export type WhoopValue = { key: WhoopMetricKey; date: IsoDate; value: number }

const HOUR_MS = 60 * 60 * 1000

/** Календарная дата момента в таймзоне пользователя (без часа смены дня). */
export function localDate(iso: string, timezone: string): IsoDate {
  return currentDate(new Date(iso), timezone, 0)
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/** Часы сна: время в постели минус бодрствование и пропуски данных. */
export function sleepHours(sleep: WhoopSleep): number | null {
  const summary = sleep.score?.stage_summary
  if (!summary || !isFiniteNumber(summary.total_in_bed_time_milli)) return null
  const asleep =
    summary.total_in_bed_time_milli -
    (summary.total_awake_time_milli ?? 0) -
    (summary.total_no_data_time_milli ?? 0)
  return asleep > 0 ? asleep / HOUR_MS : null
}

/**
 * Значения за дни. Дневной сон (nap) не считается: показатель «Сон» — про
 * ночь. Если основных снов за день несколько (разбитая ночь), они складываются.
 */
export function whoopValues(input: {
  sleeps: readonly WhoopSleep[]
  recoveries: readonly WhoopRecovery[]
  cycles: readonly WhoopCycle[]
  timezone: string
}): WhoopValue[] {
  const { timezone } = input
  const values = new Map<string, WhoopValue>()
  const put = (key: WhoopMetricKey, date: IsoDate, value: number) => {
    values.set(`${key}|${date}`, { key, date, value })
  }

  const sleepDateById = new Map<string, IsoDate>()
  const sleepTotals = new Map<IsoDate, number>()
  for (const sleep of input.sleeps) {
    const date = localDate(sleep.end, timezone)
    sleepDateById.set(sleep.id, date)
    if (sleep.nap || sleep.score_state !== 'SCORED') continue
    const hours = sleepHours(sleep)
    if (hours === null) continue
    sleepTotals.set(date, (sleepTotals.get(date) ?? 0) + hours)
  }
  for (const [date, hours] of sleepTotals) put('sleep_hours', date, round(hours, 1))

  for (const recovery of input.recoveries) {
    if (recovery.score_state !== 'SCORED' || !recovery.score) continue
    const date = sleepDateById.get(recovery.sleep_id) ?? localDate(recovery.created_at, timezone)
    const { recovery_score, resting_heart_rate, hrv_rmssd_milli } = recovery.score
    if (isFiniteNumber(recovery_score)) put('recovery', date, Math.round(recovery_score))
    if (isFiniteNumber(resting_heart_rate)) put('resting_hr', date, Math.round(resting_heart_rate))
    if (isFiniteNumber(hrv_rmssd_milli)) put('hrv', date, round(hrv_rmssd_milli, 1))
  }

  for (const cycle of input.cycles) {
    if (cycle.score_state !== 'SCORED' || !isFiniteNumber(cycle.score?.strain)) continue
    put('strain', localDate(cycle.start, timezone), round(cycle.score.strain, 1))
  }

  return [...values.values()].sort((a, b) =>
    a.date === b.date ? a.key.localeCompare(b.key) : a.date.localeCompare(b.date),
  )
}

/** Нужно ли обновить access token: с запасом в пять минут до истечения. */
export function tokenNeedsRefresh(expiresAt: string, now: Date): boolean {
  return new Date(expiresAt).getTime() - now.getTime() < 5 * 60 * 1000
}

/** С какого момента запрашивать данные: последняя синхронизация минус 3 дня
 * (WHOOP досчитывает оценки задним числом), но не раньше чем 90 дней назад. */
export function syncStart(lastSyncedAt: string | null, now: Date): Date {
  const earliest = now.getTime() - 90 * 24 * HOUR_MS
  if (lastSyncedAt === null) return new Date(earliest)
  return new Date(Math.max(earliest, new Date(lastSyncedAt).getTime() - 3 * 24 * HOUR_MS))
}

/** Пора ли синхронизироваться автоматически при открытии обзора. */
export function syncIsStale(lastSyncedAt: string | null, now: Date, hours = 3): boolean {
  if (lastSyncedAt === null) return true
  return now.getTime() - new Date(lastSyncedAt).getTime() > hours * HOUR_MS
}
