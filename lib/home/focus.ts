import type { PlanRow } from '@/lib/plan/view'
import type { PlanItem } from '@/lib/types/domain'

/**
 * Главная задача дня — первая несделанная задача на сегодня, а если их нет —
 * первый несделанный шаг недели. Порядок тот же, что в плане: перенесённое
 * со вчера идёт первым, чтобы долг не копился. Ничего не выбираем «умно»:
 * поменять главное просто — перенести лишнее кнопкой «Завтра».
 */
export function pickMainTask(
  dayRows: readonly PlanRow[],
  weekRows: readonly PlanRow[],
): PlanItem | null {
  const day = dayRows.find((row) => row.item.doneOn === null)
  if (day) return day.item
  const week = weekRows.find((row) => row.item.doneOn === null)
  return week?.item ?? null
}

export type OverallLevel = {
  /** Сумма уровней всех сфер — как общий уровень персонажа. */
  level: number
  /** Средний прогресс внутри уровня по сферам, 0–100. */
  percent: number
}

export function overallLevel(
  spheres: readonly { level: number; percent: number }[],
): OverallLevel {
  if (spheres.length === 0) return { level: 0, percent: 0 }
  const level = spheres.reduce((sum, sphere) => sum + sphere.level, 0)
  const percent = spheres.reduce((sum, sphere) => sum + sphere.percent, 0) / spheres.length
  return { level, percent: Math.max(0, Math.min(100, Math.round(percent))) }
}

/** Показатель веса для главной: первый активный, чьё название начинается с «вес». */
export function findWeightMetric<T extends { name: string; archivedAt: string | null }>(
  metrics: readonly T[],
): T | null {
  return (
    metrics.find(
      (metric) => metric.archivedAt === null && /^\s*вес/i.test(metric.name.replace(/ё/g, 'е')),
    ) ?? null
  )
}
