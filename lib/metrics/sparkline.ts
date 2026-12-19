import type { MetricPoint } from '@/lib/metrics/summary'

/**
 * Мини-график без библиотеки: пути SVG для линии замеров и линии плана.
 * На главной график должен быть лёгким — recharts весит ~350 КБ JS, а здесь
 * хватает двух линий, нарисованных на сервере.
 */

export type Sparkline = {
  /** Путь по замерам; пропуски соединяются, как в большом графике. */
  values: string
  /** Путь плана; пусто, если плана нет. */
  plan: string
  /** Последний замер — для точки на конце линии. */
  last: { x: number; y: number } | null
}

function round(value: number): number {
  return Math.round(value * 10) / 10
}

export function sparkline(points: readonly MetricPoint[], width: number, height: number, pad = 4): Sparkline {
  const numbers = points.flatMap((point) => [point.value, point.plan]).filter((n): n is number => n !== null)
  if (points.length === 0 || numbers.length === 0) return { values: '', plan: '', last: null }

  let min = Math.min(...numbers)
  let max = Math.max(...numbers)
  if (max - min < 1e-9) {
    min -= 1
    max += 1
  }

  const step = points.length > 1 ? (width - pad * 2) / (points.length - 1) : 0
  const x = (index: number) => round(pad + index * step)
  const y = (value: number) => round(pad + (1 - (value - min) / (max - min)) * (height - pad * 2))

  const path = (pick: (point: MetricPoint) => number | null) =>
    points
      .map((point, index) => ({ index, value: pick(point) }))
      .filter((item): item is { index: number; value: number } => item.value !== null)
      .map((item, order) => `${order === 0 ? 'M' : 'L'}${x(item.index)} ${y(item.value)}`)
      .join(' ')

  let last: Sparkline['last'] = null
  for (let index = points.length - 1; index >= 0; index -= 1) {
    const value = points[index].value
    if (value !== null) {
      last = { x: x(index), y: y(value) }
      break
    }
  }

  return { values: path((point) => point.value), plan: path((point) => point.plan), last }
}
