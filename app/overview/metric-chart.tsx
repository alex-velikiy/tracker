'use client'

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { formatNumber } from '@/lib/format/number'
import type { MetricPoint } from '@/lib/metrics/summary'
import { darkVariant, isSafeColor } from '@/lib/ui/sphere-colors'

const SHORT_MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']

function shortDate(date: string): string {
  const [, month, day] = date.split('-')
  return `${Number(day)} ${SHORT_MONTHS[Number(month) - 1]}`
}

function ChartTooltip({
  active,
  payload,
  label,
  unit,
}: {
  active?: boolean
  payload?: readonly { dataKey?: string | number; value?: number | null }[]
  label?: string
  unit: string
}) {
  if (!active || !payload || payload.length === 0) return null

  const value = payload.find((item) => item.dataKey === 'value')?.value
  const plan = payload.find((item) => item.dataKey === 'plan')?.value
  const suffix = unit ? ` ${unit}` : ''

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <p className="font-medium text-slate-900 dark:text-slate-100">{label ? shortDate(label) : ''}</p>
      {typeof value === 'number' ? (
        <p className="mt-1 tabular-nums text-slate-900 dark:text-slate-100">
          {formatNumber(value)}
          {suffix}
        </p>
      ) : (
        <p className="mt-1 text-slate-500 dark:text-slate-400">замера нет</p>
      )}
      {typeof plan === 'number' ? (
        <p className="tabular-nums text-slate-500 dark:text-slate-400">
          план {formatNumber(plan)}
          {suffix}
        </p>
      ) : null}
    </div>
  )
}

/**
 * Линия замеров и линия плана. План пунктиром: это и есть прогноз, в отличие
 * от сетки, которая пунктиром быть не должна. Пропуски замеров соединяются —
 * «не мерил» не значит «ноль».
 */
export function MetricChart({
  points,
  color,
  unit,
  hasPlan,
}: {
  points: readonly MetricPoint[]
  color: string
  unit: string
  hasPlan: boolean
}) {
  const safe = isSafeColor(color) ? color : '#2a78d6'
  const style = `.viz-metric{--metric:${safe}}@media (prefers-color-scheme:dark){.viz-metric{--metric:${darkVariant(safe)}}}`
  const hasValues = points.some((point) => point.value !== null)

  return (
    <div className="viz viz-metric">
      <style>{style}</style>
      <div className="h-36 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={[...points]} margin={{ top: 6, right: 6, bottom: 0, left: -20 }}>
            <CartesianGrid stroke="var(--viz-grid)" strokeWidth={1} vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={shortDate}
              stroke="var(--viz-axis)"
              tick={{ fill: 'var(--viz-ink)', fontSize: 10 }}
              tickLine={false}
              minTickGap={28}
            />
            <YAxis
              stroke="var(--viz-axis)"
              tick={{ fill: 'var(--viz-ink)', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={44}
              domain={['auto', 'auto']}
              tickFormatter={(value: number) => formatNumber(value)}
            />
            <Tooltip
              content={<ChartTooltip unit={unit} />}
              cursor={{ stroke: 'var(--viz-axis)', strokeWidth: 1 }}
            />
            {hasPlan ? (
              <Line
                type="linear"
                dataKey="plan"
                stroke="var(--viz-ink)"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
                activeDot={false}
                isAnimationActive={false}
              />
            ) : null}
            {hasValues ? (
              <Line
                type="monotone"
                dataKey="value"
                stroke="var(--metric)"
                strokeWidth={2}
                connectNulls
                dot={{ r: 2, fill: 'var(--metric)', strokeWidth: 0 }}
                activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--viz-surface)' }}
                isAnimationActive={false}
              />
            ) : null}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
