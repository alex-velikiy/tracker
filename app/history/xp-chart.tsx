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

import type { SeriesPoint } from '@/lib/scoring/history'
import { darkVariant, isSafeColor } from '@/lib/ui/sphere-colors'

export type ChartSphere = {
  id: string
  name: string
  color: string
}

/** «16 авг» — на оси нужен минимум, дату целиком показывает подсказка. */
const SHORT_MONTHS = [
  'янв',
  'фев',
  'мар',
  'апр',
  'мая',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек',
]

function shortDate(date: string): string {
  const [, month, day] = date.split('-')
  return `${Number(day)} ${SHORT_MONTHS[Number(month) - 1]}`
}

function fullDate(date: string): string {
  const [year, month, day] = date.split('-')
  return `${Number(day)} ${SHORT_MONTHS[Number(month) - 1]} ${year}`
}

type Row = { date: string } & Record<string, number | string>

function toRows(points: readonly SeriesPoint[]): Row[] {
  return points.map((point) => ({ date: point.date, ...point.values }))
}

/**
 * Переменные серий объявляются здесь, а не инлайном на каждой линии: тёмные
 * шаги — отдельные значения, а медиазапрос в атрибут style не поместится.
 * Цвета приходят из БД, где ограничены CHECK-ом, но перед подстановкой в CSS
 * проверяются ещё раз.
 */
function seriesStyles(spheres: readonly ChartSphere[]): string {
  const light = spheres
    .map((sphere, index) =>
      isSafeColor(sphere.color) ? `--series-${index}:${sphere.color};` : '',
    )
    .join('')

  const dark = spheres
    .map((sphere, index) =>
      isSafeColor(sphere.color)
        ? `--series-${index}:${darkVariant(sphere.color)};`
        : '',
    )
    .join('')

  return `.viz-series{${light}}@media (prefers-color-scheme:dark){.viz-series{${dark}}}`
}

function ChartTooltip({
  active,
  payload,
  label,
  spheres,
}: {
  active?: boolean
  payload?: readonly { dataKey?: string | number; value?: number }[]
  label?: string
  spheres: readonly ChartSphere[]
}) {
  if (!active || !payload || payload.length === 0) return null

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <p className="font-medium text-slate-900 dark:text-slate-100">
        {label ? fullDate(label) : ''}
      </p>
      <ul className="mt-1.5 space-y-1">
        {payload.map((item) => {
          const index = spheres.findIndex((sphere) => sphere.id === item.dataKey)
          if (index === -1) return null

          return (
            <li key={String(item.dataKey)} className="flex items-center gap-2">
              <span
                aria-hidden
                style={{ backgroundColor: `var(--series-${index})` }}
                className="size-2 shrink-0 rounded-full"
              />
              <span className="text-slate-600 dark:text-slate-300">
                {spheres[index].name}
              </span>
              <span className="ml-auto tabular-nums text-slate-900 dark:text-slate-100">
                {item.value} XP
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function XpChart({
  points,
  spheres,
}: {
  points: readonly SeriesPoint[]
  spheres: readonly ChartSphere[]
}) {
  const rows = toRows(points)

  return (
    <div className="viz viz-series">
      <style>{seriesStyles(spheres)}</style>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 4, left: -16 }}>
            {/* Сплошные волосяные линии: пунктир читается как «прогноз» */}
            <CartesianGrid stroke="var(--viz-grid)" strokeWidth={1} vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={shortDate}
              stroke="var(--viz-axis)"
              tick={{ fill: 'var(--viz-ink)', fontSize: 11 }}
              tickLine={false}
              minTickGap={24}
            />
            <YAxis
              stroke="var(--viz-axis)"
              tick={{ fill: 'var(--viz-ink)', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={48}
            />
            <Tooltip
              content={<ChartTooltip spheres={spheres} />}
              cursor={{ stroke: 'var(--viz-axis)', strokeWidth: 1 }}
            />

            {spheres.map((sphere, index) => (
              <Line
                key={sphere.id}
                type="monotone"
                dataKey={sphere.id}
                name={sphere.name}
                stroke={`var(--series-${index})`}
                strokeWidth={2}
                dot={false}
                activeDot={{
                  r: 4,
                  strokeWidth: 2,
                  stroke: 'var(--viz-surface)',
                }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/*
        Легенда обязательна при двух и более сериях: идентичность серии не должна
        держаться на одном цвете. Три цвета палитры в светлой теме не дотягивают
        до контраста 3:1 к белому фону — подписи здесь и таблица ниже это и
        компенсируют. Для одной серии легенда не нужна: её называет заголовок.
      */}
      {spheres.length > 1 ? (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
          {spheres.map((sphere, index) => (
            <li key={sphere.id} className="flex items-center gap-1.5 text-xs">
              <span
                aria-hidden
                style={{ backgroundColor: `var(--series-${index})` }}
                className="size-2.5 shrink-0 rounded-full"
              />
              <span className="text-slate-600 dark:text-slate-300">{sphere.name}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
