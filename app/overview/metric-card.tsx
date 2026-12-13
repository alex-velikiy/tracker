import { MetricChart } from '@/app/overview/metric-chart'
import type { IsoDate } from '@/lib/dates/day'
import { formatLongDate } from '@/lib/format/date'
import { formatNumber, formatSigned, formatWithUnit } from '@/lib/format/number'
import {
  buildMetricSeries,
  chartWindow,
  summarizeMetric,
  type DatedValue,
} from '@/lib/metrics/summary'
import type { Metric } from '@/lib/types/domain'
import { sphereColorVars } from '@/lib/ui/sphere-colors'

/** Сколько дней истории максимум показывает мини-график. */
const CHART_MAX_DAYS = 120

function daysWord(count: number): string {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return 'день'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'дня'
  return 'дней'
}

/**
 * Карточка показателя. Тон ровный и без оценок: отставание от плана — это
 * информация, а не упрёк (CLAUDE.md, раздел 1: система переживает плохую неделю).
 */
export function MetricCard({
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
  const year = today.slice(0, 4)
  const unit = metric.unit

  const headline =
    summary.mode === 'norm' ? summary.average7 : (summary.latest?.value ?? null)

  return (
    <li className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex items-baseline justify-between gap-3">
        <p className="flex min-w-0 items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-50">
          <span
            aria-hidden
            style={sphereColorVars(metric.color)}
            className="sphere-bg size-2.5 shrink-0 rounded-full"
          />
          <span className="truncate">{metric.name}</span>
        </p>
        {summary.mode === 'trend' && metric.targetValue !== null && metric.targetDate !== null ? (
          <p className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
            цель {formatWithUnit(metric.targetValue, unit)} к {formatLongDate(metric.targetDate, year)}
          </p>
        ) : summary.mode === 'norm' && metric.targetValue !== null ? (
          <p className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
            норма {metric.higherIsBetter ? 'от' : 'до'} {formatWithUnit(metric.targetValue, unit)} в день
          </p>
        ) : null}
      </div>

      {headline === null ? (
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
          Замеров пока нет — первое значение вносится в быстром вводе выше.
        </p>
      ) : (
        <>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
              {formatNumber(headline)}
              {unit ? <span className="ml-1 text-base font-normal text-slate-500">{unit}</span> : null}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {summary.mode === 'norm'
                ? `среднее за 7 дней · заполнено ${summary.filled7} из 7`
                : summary.latest && summary.latest.date !== today
                  ? `на ${formatLongDate(summary.latest.date, year)}`
                  : 'сегодня'}
              {summary.change30 !== null && summary.mode !== 'norm'
                ? ` · за месяц ${formatSigned(summary.change30)}`
                : ''}
            </p>
          </div>

          {summary.mode === 'trend' && summary.progressPercent !== null ? (
            <div className="mt-3 space-y-1.5">
              <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="sphere-bg h-full rounded-full"
                  style={{ width: `${summary.progressPercent}%`, ...sphereColorVars(metric.color) }}
                />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Пройдено {Math.round(summary.progressPercent)}%
                {summary.remaining !== null && summary.remaining !== 0
                  ? ` · осталось ${formatWithUnit(Math.abs(summary.remaining), unit)}`
                  : ''}
                {summary.daysLeft !== null
                  ? ` · ${summary.daysLeft} ${daysWord(summary.daysLeft)} до срока`
                  : ''}
              </p>
              {summary.planToday !== null && summary.aheadBy !== null ? (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  По плану сейчас {formatWithUnit(summary.planToday, unit)}
                  {Math.abs(summary.aheadBy) < 0.05
                    ? ' — ровно по графику.'
                    : summary.aheadBy > 0
                      ? ` — опережение на ${formatWithUnit(summary.aheadBy, unit)}.`
                      : ` — до плана ${formatWithUnit(-summary.aheadBy, unit)}.`}
                </p>
              ) : null}
            </div>
          ) : null}

          {summary.mode === 'norm' && summary.normHits7 !== null ? (
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Норма выполнена в {summary.normHits7} из 7 последних дней
              {summary.latest?.date === today
                ? ` · сегодня ${formatWithUnit(summary.latest.value, unit)}`
                : ''}
              .
            </p>
          ) : null}

          <div className="mt-3">
            <MetricChart
              points={points}
              color={metric.color}
              unit={unit}
              hasPlan={summary.mode !== 'none'}
            />
          </div>
        </>
      )}
    </li>
  )
}
