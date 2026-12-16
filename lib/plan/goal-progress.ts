import { daysBetween, type IsoDate } from '@/lib/dates/day'
import { formatLongDate } from '@/lib/format/date'
import { formatNumber, formatWithUnit } from '@/lib/format/number'
import { pluralize } from '@/lib/format/plural'
import { summarizeMetric, type DatedValue } from '@/lib/metrics/summary'
import type { Goal, Metric } from '@/lib/types/domain'

/**
 * Строки для карточки цели. Чистые функции: всё приходит аргументами.
 *
 * Если цель опирается на показатель, её прогресс — это прогресс показателя:
 * вес вводится один раз в «Обзоре», а цель его только читает.
 */

export type GoalProgress = {
  /** «72,5 кг из 80 кг · по плану 73,1» или null, если показателя нет. */
  progress: string | null
  /** Доля пути 0–100 для полоски; null — полоску не рисуем. */
  percent: number | null
  /** «до 30 июня 2027 · осталось 196 дней» или null без срока. */
  deadline: string | null
}

export function goalDeadline(targetDate: IsoDate | null, today: IsoDate): string | null {
  if (targetDate === null) return null

  const left = daysBetween(today, targetDate)
  const date = formatLongDate(targetDate, today.slice(0, 4))
  if (left < 0) return `срок был ${date}`
  if (left === 0) return 'срок сегодня'
  return `до ${date} · осталось ${pluralize(left, 'день', 'дня', 'дней')}`
}

export function goalProgress(input: {
  goal: Goal
  metric: Metric | null
  values: readonly DatedValue[]
  today: IsoDate
}): GoalProgress {
  const { goal, metric, today } = input
  // Срок цели важнее, но если его не задали, подходит срок показателя.
  const deadline = goalDeadline(goal.targetDate ?? metric?.targetDate ?? null, today)

  if (metric === null) return { progress: null, percent: null, deadline }

  const summary = summarizeMetric({ goal: metric, values: input.values, today })
  if (summary.latest === null) {
    return { progress: `${metric.name}: замеров ещё нет`, percent: null, deadline }
  }

  const parts: string[] = []
  const current = formatWithUnit(summary.latest.value, metric.unit)

  if (summary.mode === 'trend' && metric.targetValue !== null) {
    parts.push(`${current} из ${formatWithUnit(metric.targetValue, metric.unit)}`)
    if (summary.planToday !== null) parts.push(`по плану ${formatNumber(summary.planToday)}`)
  } else if (summary.mode === 'norm' && metric.targetValue !== null) {
    parts.push(`${current}, норма ${formatWithUnit(metric.targetValue, metric.unit)}`)
  } else {
    parts.push(`сейчас ${current}`)
  }

  return {
    progress: parts.join(' · '),
    percent: summary.mode === 'trend' ? summary.progressPercent : null,
    deadline,
  }
}
