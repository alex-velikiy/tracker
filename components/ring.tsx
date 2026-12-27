import type { ReactNode } from 'react'

/** Кольцо прогресса. Цвет дуги берётся из currentColor, внутри — что угодно. */
export function Ring({
  percent,
  size,
  stroke,
  className = 'text-accent',
  children,
}: {
  percent: number
  size: number
  stroke: number
  className?: string
  children?: ReactNode
}) {
  const radius = (size - stroke) / 2
  const length = 2 * Math.PI * radius
  const share = Math.max(0, Math.min(100, percent)) / 100

  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden className={`-rotate-90 ${className}`}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-line" />
        {share > 0 ? (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${length * share} ${length}`}
            className="transition-[stroke-dasharray] duration-500"
          />
        ) : null}
      </svg>
      <span className="absolute inset-0 grid place-items-center">{children}</span>
    </span>
  )
}
