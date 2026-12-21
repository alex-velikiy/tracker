/**
 * Столбики по месяцам без библиотеки: SVG рисуется на сервере, JS в браузер
 * не уходит (как мини-график веса на главной).
 */

export type BarSeries = { key: string; className: string; label: string }

export type BarMonth = {
  label: string
  /** По одному значению на серию; null — данных нет. */
  values: (number | null)[]
  /** Подпись над группой, уже отформатированная. */
  caption?: string
}

const WIDTH = 320
const HEIGHT = 120
const TOP = 14
const BOTTOM = 16

export function MonthBars({
  months,
  series,
  ariaLabel,
}: {
  months: readonly BarMonth[]
  series: readonly BarSeries[]
  ariaLabel: string
}) {
  const numbers = months.flatMap((month) => month.values).filter((value): value is number => value !== null)
  const max = Math.max(0, ...numbers)
  const min = Math.min(0, ...numbers)
  const span = max - min || 1
  const plot = HEIGHT - TOP - BOTTOM
  const y = (value: number) => TOP + ((max - value) / span) * plot
  const zero = y(0)

  const groupWidth = WIDTH / Math.max(months.length, 1)
  const gap = 3
  const barWidth = Math.max(3, (groupWidth - 8 - gap * (series.length - 1)) / series.length)

  return (
    <div>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="money h-auto w-full" role="img" aria-label={ariaLabel}>
        <line x1={0} x2={WIDTH} y1={zero} y2={zero} strokeWidth={1} className="stroke-slate-200 dark:stroke-slate-700" />
        {months.map((month, index) => {
          const left = index * groupWidth + 4
          return (
            <g key={month.label + index}>
              {month.values.map((value, seriesIndex) => {
                if (value === null) return null
                const top = Math.min(y(value), zero)
                const height = Math.max(Math.abs(y(value) - zero), value === 0 ? 0 : 1.5)
                return (
                  <rect
                    key={series[seriesIndex]?.key ?? seriesIndex}
                    x={left + seriesIndex * (barWidth + gap)}
                    y={top}
                    width={barWidth}
                    height={height}
                    rx={1.5}
                    className={series[seriesIndex]?.className}
                  />
                )
              })}
              {month.caption ? (
                <text
                  x={left + (groupWidth - 8) / 2}
                  y={9}
                  textAnchor="middle"
                  className="fill-slate-500 text-[8px] dark:fill-slate-400"
                >
                  {month.caption}
                </text>
              ) : null}
              <text
                x={left + (groupWidth - 8) / 2}
                y={HEIGHT - 4}
                textAnchor="middle"
                className="fill-slate-500 text-[9px] dark:fill-slate-400"
              >
                {month.label}
              </text>
            </g>
          )
        })}
      </svg>
      {series.length > 1 ? (
        <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
          {series.map((item) => (
            <span key={item.key} className="inline-flex items-center gap-1.5">
              <svg viewBox="0 0 8 8" className="size-2.5" aria-hidden>
                <rect width={8} height={8} rx={2} className={item.className} />
              </svg>
              {item.label}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}
