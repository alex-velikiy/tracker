import { describe, expect, it } from 'vitest'

import { allTimeTotals, seasonBounds, summarizeSeason } from '@/lib/scoring/season'
import type { Entry, EntryStatus } from '@/lib/types/domain'

const A = 'sphere-a'
const TASK = 'task-1'

let sequence = 0

function entry(
  date: string,
  status: EntryStatus,
  xpDelta: number,
  options: { taskId?: string | null; sphereId?: string } = {},
): Entry {
  sequence += 1
  return {
    id: `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`,
    userId: '11111111-1111-4111-8111-111111111111',
    sphereId: options.sphereId ?? A,
    taskId: options.taskId === undefined ? TASK : options.taskId,
    seasonId: '44444444-4444-4444-8444-444444444444',
    date,
    status,
    xpDelta,
    note: null,
    createdAt: `2026-08-16T00:00:${String(sequence).padStart(2, '0')}Z`,
  }
}

const spheres = [
  { id: A, name: 'Здоровье', color: '#2a78d6', xpPerLevel: 100, levelGrowthPercent: 0, hpFloor: -50 },
]

describe('seasonBounds', () => {
  it('считает последний день включительно', () => {
    const bounds = seasonBounds({
      startDate: '2026-08-01',
      lengthDays: 30,
      today: '2026-08-01',
    })

    expect(bounds.endDate).toBe('2026-08-30')
    expect(bounds.dayNumber).toBe(1)
    expect(bounds.daysLeft).toBe(30)
    expect(bounds.isOver).toBe(false)
  })

  it('в последний день сезон ещё не закончен', () => {
    const bounds = seasonBounds({
      startDate: '2026-08-01',
      lengthDays: 30,
      today: '2026-08-30',
    })

    expect(bounds.dayNumber).toBe(30)
    expect(bounds.daysLeft).toBe(1)
    expect(bounds.isOver).toBe(false)
  })

  it('на следующий день после конца срок вышел', () => {
    const bounds = seasonBounds({
      startDate: '2026-08-01',
      lengthDays: 30,
      today: '2026-08-31',
    })

    expect(bounds.isOver).toBe(true)
    expect(bounds.daysLeft).toBe(0)
  })

  it('переходит через границу месяца и года', () => {
    expect(
      seasonBounds({ startDate: '2026-12-20', lengthDays: 30, today: '2026-12-20' })
        .endDate,
    ).toBe('2027-01-18')
  })

  it('учитывает високосный февраль', () => {
    expect(
      seasonBounds({ startDate: '2028-02-01', lengthDays: 30, today: '2028-02-01' })
        .endDate,
    ).toBe('2028-03-01')
    expect(
      seasonBounds({ startDate: '2026-02-01', lengthDays: 30, today: '2026-02-01' })
        .endDate,
    ).toBe('2026-03-02')
  })

  it('сезон в будущем даёт нулевой номер дня', () => {
    const bounds = seasonBounds({
      startDate: '2026-09-01',
      lengthDays: 30,
      today: '2026-08-16',
    })

    expect(bounds.dayNumber).toBe(0)
    expect(bounds.isOver).toBe(false)
  })
})

describe('summarizeSeason', () => {
  it('на пустом сезоне даёт нули', () => {
    const summary = summarizeSeason({ entries: [], spheres })

    expect(summary.totalXp).toBe(0)
    expect(summary.activeDays).toBe(0)
    expect(summary.spheres[0].progress.level).toBe(0)
  })

  it('считает XP и уровень по сфере', () => {
    const summary = summarizeSeason({
      entries: [
        entry('2026-08-01', 'full', 150),
        entry('2026-08-02', 'full', 100, { taskId: 'task-2' }),
      ],
      spheres,
    })

    expect(summary.totalXp).toBe(250)
    expect(summary.spheres[0].progress.level).toBe(2)
  })

  it('переотметка не задваивает день', () => {
    const entries = [
      entry('2026-08-01', 'full', 15),
      entry('2026-08-01', 'adjustment', -15),
      entry('2026-08-01', 'min', 5),
    ]

    const summary = summarizeSeason({ entries, spheres })

    // XP сходится к весу последней отметки
    expect(summary.totalXp).toBe(5)
    // а день засчитан один раз и именно как минимум
    expect(summary.fullCount).toBe(0)
    expect(summary.minCount).toBe(1)
    expect(summary.activeDays).toBe(1)
  })

  it('снятая отметка не идёт в активные дни', () => {
    const summary = summarizeSeason({
      entries: [
        entry('2026-08-01', 'full', 15),
        entry('2026-08-01', 'cleared', -15),
      ],
      spheres,
    })

    expect(summary.activeDays).toBe(0)
    expect(summary.fullCount).toBe(0)
    expect(summary.totalXp).toBe(0)
  })

  it('разделяет пропуски и rest-дни', () => {
    const summary = summarizeSeason({
      entries: [
        entry('2026-08-01', 'missed', -5),
        entry('2026-08-02', 'rest', 0),
        entry('2026-08-03', 'full', 15),
      ],
      spheres,
    })

    expect(summary.missedCount).toBe(1)
    expect(summary.restCount).toBe(1)
    expect(summary.fullCount).toBe(1)
    expect(summary.activeDays).toBe(1)
  })

  it('один день с двумя задачами считается одним активным днём', () => {
    const summary = summarizeSeason({
      entries: [
        entry('2026-08-01', 'full', 15),
        entry('2026-08-01', 'full', 10, { taskId: 'task-2' }),
      ],
      spheres,
    })

    expect(summary.fullCount).toBe(2)
    expect(summary.activeDays).toBe(1)
  })

  it('в итогах показывает пол, а сумму держит честной', () => {
    const summary = summarizeSeason({
      entries: [entry('2026-08-01', 'missed', -300)],
      spheres,
    })

    expect(summary.totalXp).toBe(-300)
    expect(summary.spheres[0].progress.displayXp).toBe(-50)
    expect(summary.spheres[0].progress.isAtFloor).toBe(true)
  })

  it('ручная корректировка без задачи идёт в XP, но не в дни', () => {
    const summary = summarizeSeason({
      entries: [entry('2026-08-01', 'adjustment', -20, { taskId: null })],
      spheres,
    })

    expect(summary.totalXp).toBe(-20)
    expect(summary.activeDays).toBe(0)
  })
})

describe('allTimeTotals', () => {
  const spheresFor = (hpFloor = -50) => [
    { id: A, name: 'Здоровье', color: '#2a78d6', xpPerLevel: 100, levelGrowthPercent: 0, hpFloor },
    { id: 'sphere-b', name: 'Работа', color: '#eb6834', xpPerLevel: 100, levelGrowthPercent: 0, hpFloor },
  ]

  function summaries(bySeason: Record<string, Entry[]>) {
    const map = new Map<string, ReturnType<typeof summarizeSeason>>()
    for (const [id, entries] of Object.entries(bySeason)) {
      const touched = new Set(entries.map((e) => e.sphereId))
      map.set(
        id,
        summarizeSeason({
          entries,
          spheres: spheresFor().filter((s) => touched.has(s.id)),
        }),
      )
    }
    return map
  }

  it('на пустой истории даёт нули', () => {
    const result = allTimeTotals({ seasonIds: [], summaryBySeason: new Map() })
    expect(result.total).toBe(0)
    expect(result.spheres).toEqual([])
  })

  it('складывает XP сферы по всем сезонам, включая завершённые', () => {
    const map = summaries({
      s1: [entry('2026-01-05', 'full', 300)],
      s2: [entry('2026-05-05', 'full', 200)],
    })

    const result = allTimeTotals({ seasonIds: ['s1', 's2'], summaryBySeason: map })

    expect(result.total).toBe(500)
    expect(result.spheres).toHaveLength(1)
    expect(result.spheres[0].total).toBe(500)
    expect(result.spheres[0].bySeason.get('s1')).toBe(300)
    expect(result.spheres[0].bySeason.get('s2')).toBe(200)
  })

  it('считает итог каждого сезона отдельно', () => {
    const map = summaries({
      s1: [
        entry('2026-01-05', 'full', 300),
        entry('2026-01-06', 'full', 100, { sphereId: 'sphere-b' }),
      ],
    })

    const result = allTimeTotals({ seasonIds: ['s1'], summaryBySeason: map })
    expect(result.bySeason.get('s1')).toBe(400)
  })

  it('сортирует сферы по общему вкладу', () => {
    const map = summaries({
      s1: [
        entry('2026-01-05', 'full', 50),
        entry('2026-01-06', 'full', 400, { sphereId: 'sphere-b' }),
      ],
    })

    const result = allTimeTotals({ seasonIds: ['s1'], summaryBySeason: map })
    expect(result.spheres.map((s) => s.sphereId)).toEqual(['sphere-b', A])
  })

  it('берёт значения с учётом пола, как и карточки сезонов', () => {
    const map = summaries({ s1: [entry('2026-01-05', 'missed', -300)] })

    const result = allTimeTotals({ seasonIds: ['s1'], summaryBySeason: map })
    // в журнале честные -300, но сезон показывал -50, и итог сходится с ним
    expect(result.total).toBe(-50)
  })

  it('пропускает сезоны без сводки', () => {
    const map = summaries({ s1: [entry('2026-01-05', 'full', 100)] })

    const result = allTimeTotals({ seasonIds: ['s1', 'missing'], summaryBySeason: map })
    expect(result.total).toBe(100)
    expect(result.bySeason.has('missing')).toBe(false)
  })
})
