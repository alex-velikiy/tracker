import { describe, expect, it } from 'vitest'

import { buildXpSeries, groupEntriesByDay } from '@/lib/scoring/history'
import type { Entry, EntryStatus } from '@/lib/types/domain'

const A = 'sphere-a'
const B = 'sphere-b'

let sequence = 0

function entry(
  date: string,
  xpDelta: number,
  options: { sphereId?: string; status?: EntryStatus } = {},
): Entry {
  sequence += 1
  return {
    id: `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`,
    userId: '11111111-1111-4111-8111-111111111111',
    sphereId: options.sphereId ?? A,
    taskId: '33333333-3333-4333-8333-333333333333',
    seasonId: '44444444-4444-4444-8444-444444444444',
    date,
    status: options.status ?? 'full',
    xpDelta,
    note: null,
    createdAt: `2026-08-16T00:00:${String(sequence).padStart(2, '0')}Z`,
  }
}

const spheres = [
  { id: A, hpFloor: -50 },
  { id: B, hpFloor: -50 },
]

describe('buildXpSeries', () => {
  it('даёт точку на каждый день окна, даже пустой', () => {
    const series = buildXpSeries({
      entries: [],
      spheres,
      fromDate: '2026-08-14',
      toDate: '2026-08-16',
    })

    expect(series.map((point) => point.date)).toEqual([
      '2026-08-14',
      '2026-08-15',
      '2026-08-16',
    ])
    expect(series[0].values[A]).toBe(0)
  })

  it('накапливает XP по дням', () => {
    const series = buildXpSeries({
      entries: [
        entry('2026-08-14', 10),
        entry('2026-08-15', 5),
        entry('2026-08-16', -3),
      ],
      spheres,
      fromDate: '2026-08-14',
      toDate: '2026-08-16',
    })

    expect(series.map((point) => point.values[A])).toEqual([10, 15, 12])
  })

  it('держит значение на дне без записей', () => {
    const series = buildXpSeries({
      entries: [entry('2026-08-14', 10)],
      spheres,
      fromDate: '2026-08-14',
      toDate: '2026-08-16',
    })

    expect(series.map((point) => point.values[A])).toEqual([10, 10, 10])
  })

  it('берёт точку отсчёта из записей до начала окна', () => {
    // иначе график за последние дни начинался бы с нуля
    const series = buildXpSeries({
      entries: [entry('2026-07-01', 100), entry('2026-08-15', 5)],
      spheres,
      fromDate: '2026-08-14',
      toDate: '2026-08-16',
    })

    expect(series.map((point) => point.values[A])).toEqual([100, 105, 105])
  })

  it('игнорирует записи после конца окна', () => {
    const series = buildXpSeries({
      entries: [entry('2026-08-14', 10), entry('2026-08-20', 999)],
      spheres,
      fromDate: '2026-08-14',
      toDate: '2026-08-16',
    })

    expect(series.at(-1)?.values[A]).toBe(10)
  })

  it('не опускает линию ниже пола сферы', () => {
    const series = buildXpSeries({
      entries: [entry('2026-08-14', -300)],
      spheres,
      fromDate: '2026-08-14',
      toDate: '2026-08-15',
    })

    expect(series[0].values[A]).toBe(-50)
    expect(series[1].values[A]).toBe(-50)
  })

  it('после обрезки полом продолжает считать от честной суммы', () => {
    // журнал честный: -300 + 260 = -40, это выше пола
    const series = buildXpSeries({
      entries: [entry('2026-08-14', -300), entry('2026-08-15', 260)],
      spheres,
      fromDate: '2026-08-14',
      toDate: '2026-08-15',
    })

    expect(series[0].values[A]).toBe(-50)
    expect(series[1].values[A]).toBe(-40)
  })

  it('разносит сферы независимо', () => {
    const series = buildXpSeries({
      entries: [
        entry('2026-08-14', 10),
        entry('2026-08-14', -20, { sphereId: B }),
      ],
      spheres,
      fromDate: '2026-08-14',
      toDate: '2026-08-14',
    })

    expect(series[0].values).toEqual({ [A]: 10, [B]: -20 })
  })

  it('игнорирует записи неизвестных сфер', () => {
    const series = buildXpSeries({
      entries: [entry('2026-08-14', 10, { sphereId: 'archived' })],
      spheres,
      fromDate: '2026-08-14',
      toDate: '2026-08-14',
    })

    expect(series[0].values).toEqual({ [A]: 0, [B]: 0 })
  })

  it('переходит через границу месяца', () => {
    const series = buildXpSeries({
      entries: [],
      spheres,
      fromDate: '2026-01-30',
      toDate: '2026-02-02',
    })

    expect(series.map((point) => point.date)).toEqual([
      '2026-01-30',
      '2026-01-31',
      '2026-02-01',
      '2026-02-02',
    ])
  })
})

describe('groupEntriesByDay', () => {
  it('группирует по дням, свежие сверху', () => {
    const groups = groupEntriesByDay([
      entry('2026-08-14', 10),
      entry('2026-08-16', 5),
      entry('2026-08-15', -3),
    ])

    expect(groups.map((group) => group.date)).toEqual([
      '2026-08-16',
      '2026-08-15',
      '2026-08-14',
    ])
  })

  it('считает итог дня', () => {
    const groups = groupEntriesByDay([
      entry('2026-08-16', 15),
      entry('2026-08-16', -20),
      entry('2026-08-16', 5),
    ])

    expect(groups).toHaveLength(1)
    expect(groups[0].xpTotal).toBe(0)
    expect(groups[0].entries).toHaveLength(3)
  })

  it('внутри дня сохраняет порядок появления', () => {
    const first = entry('2026-08-16', 15)
    const second = entry('2026-08-16', -15, { status: 'adjustment' })
    const third = entry('2026-08-16', 5, { status: 'min' })

    const groups = groupEntriesByDay([third, first, second])

    expect(groups[0].entries.map((e) => e.id)).toEqual([first.id, second.id, third.id])
  })

  it('на пустом журнале даёт пустой список', () => {
    expect(groupEntriesByDay([])).toEqual([])
  })
})
