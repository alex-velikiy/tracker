import Link from 'next/link'

import type { IsoDate } from '@/lib/dates/day'
import { formatLongDate } from '@/lib/format/date'
import { formatNumber, formatSigned, formatWithUnit } from '@/lib/format/number'
import { sparkline } from '@/lib/metrics/sparkline'
import { buildMetricSeries, chartWindow, summarizeMetric, type DatedValue } from '@/lib/metrics/summary'
import type { Metric } from '@/lib/types/domain'
import { sphereColorVars } from '@/lib/ui/sphere-colors'

const WIDTH = 320
const HEIGHT = 72
/** Сколько дней истории показывает мини-график. */
const CHART_MAX_DAYS = 120

/**
 * Вес на главной: цифра, путь к цели и лёгкий график без JS. Подробный
 * график с подсказками — в «Обзоре».
 */
export function WeightCard({
  metric,
  values,
  today,
}: {
  metric: Metric
  values: readonly DatedValue[]
  today: IsoDate
}) {
  const summary = summarizeMetric({ goal: metric, values, today })
  const window = chartWindow({ goal: metric, values, today, maxDays: CHART_MAX_DAYS })
  const points = buildMetricSeries({ goal: metric, values, ...window })
  const line = sparkline(points, WIDTH, HEIGHT)
  const year = today.slice(0, 4)
  const latest = summary.latest

  return (
    <section className="mt-6 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium text-slate-900 dark:text-slate-50">{metric.name}</p>
        <Link href="/overview" className="text-xs text-slate-500 underline-offset-2 hover:underline dark:text-slate-400">
          подробнее →
        </Link>
      </div>

      {latest === null ? (
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Замеров пока нет — первый можно внести в{' '}
          <Link href="/overview" className="underline underline-offset-2">
            «Обзоре»
          </Link>
          .
        </p>
      ) : (
        <>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
              {formatNumber(latest.value)}
              {metric.unit ? <span className="ml-1 text-base font-normal text-slate-500">{metric.unit}</span> : null}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {latest.date === today ? 'сегодня' : `на ${formatLongDate(latest.date, year)}`}
              {summary.change30 !== null ? ` · за месяц ${formatSigned(summary.change30)}` : ''}
              {metric.targetValue !== null
                ? ` · цель ${formatWithUnit(metric.targetValue, metric.unit)}${metric.targetDate ? ` к ${formatLongDate(metric.targetDate, year)}` : ''}`
                : ''}
            </p>
          </div>

          {line.values !== '' ? (
            <svg
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              className="sphere-text mt-3 h-auto w-full"
              role="img"
              aria-label={`График: ${metric.name}`}
              style={sphereColorVars(metric.color)}
            >
              {line.plan !== '' ? (
                <path
                  d={line.plan}
                  fill="none"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  vectorEffect="non-scaling-stroke"
                  className="stroke-slate-300 dark:stroke-slate-600"
                />
              ) : null}
              <path
                d={line.values}
                fill="none"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                stroke="currentColor"
              />
              {line.last ? (
                <circle cx={line.last.x} cy={line.last.y} r={3.5} fill="currentColor" />
              ) : null}
            </svg>
          ) : null}

          {summary.mode === 'trend' && summary.planToday !== null && summary.aheadBy !== null ? (
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              По плану сейчас {formatWithUnit(summary.planToday, metric.unit)}
              {Math.abs(summary.aheadBy) < 0.05
                ? ' — ровно по графику.'
                : summary.aheadBy > 0
                  ? ` — опережение на ${formatWithUnit(summary.aheadBy, metric.unit)}.`
                  : ` — до плана ${formatWithUnit(-summary.aheadBy, metric.unit)}.`}
            </p>
          ) : null}
        </>
      )}
    </section>
  )
}
