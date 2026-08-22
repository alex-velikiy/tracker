import { describe, expect, it } from 'vitest'

import { toCsv } from '@/lib/export/csv'
import {
  buildDump,
  buildJournalRows,
  exportFileName,
  JOURNAL_COLUMNS,
} from '@/lib/export/dump'
import type { Entry, Season, Sphere, Task } from '@/lib/types/domain'

const SPHERE_ID = '22222222-2222-4222-8222-222222222222'
const TASK_ID = '33333333-3333-4333-8333-333333333333'
const SEASON_ID = '44444444-4444-4444-8444-444444444444'

const sphere: Sphere = {
  id: SPHERE_ID,
  userId: '11111111-1111-4111-8111-111111111111',
  name: 'Здоровье',
  color: '#2a78d6',
  sortOrder: 0,
  xpPerLevel: 100,
  levelGrowthPercent: 20,
  hpFloor: -50,
  isActive: true,
  createdAt: '2026-08-01T00:00:00Z',
  archivedAt: null,
}

const task: Task = {
  id: TASK_ID,
  userId: sphere.userId,
  sphereId: SPHERE_ID,
  title: 'Тренировка',
  notes: null,
  kind: 'daily',
  xpFull: 15,
  xpMin: 5,
  xpMiss: -5,
  xpValue: null,
  dailyCap: null,
  restDaysPerWeek: 1,
  isActive: true,
  createdDate: '2026-08-01',
  createdAt: '2026-08-01T00:00:00Z',
  archivedAt: null,
}

const season: Season = {
  id: SEASON_ID,
  userId: sphere.userId,
  name: 'Сезон 1',
  startDate: '2026-08-01',
  lengthDays: 90,
  endedAt: null,
  createdAt: '2026-08-01T00:00:00Z',
}

let sequence = 0

function entry(date: string, xpDelta: number, overrides: Partial<Entry> = {}): Entry {
  sequence += 1
  return {
    id: `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`,
    userId: sphere.userId,
    sphereId: SPHERE_ID,
    taskId: TASK_ID,
    seasonId: SEASON_ID,
    date,
    status: 'full',
    xpDelta,
    note: null,
    createdAt: `2026-08-16T00:00:${String(sequence).padStart(2, '0')}Z`,
    ...overrides,
  }
}

describe('buildDump', () => {
  it('складывает все сущности и помечает версию формата', () => {
    const dump = buildDump({
      exportedAt: '2026-08-16T12:00:00Z',
      settings: null,
      seasons: [season],
      spheres: [sphere],
      tasks: [task],
      entries: [entry('2026-08-02', 15)],
    })

    expect(dump.version).toBe(1)
    expect(dump.exportedAt).toBe('2026-08-16T12:00:00Z')
    expect(dump.spheres).toHaveLength(1)
    expect(dump.tasks).toHaveLength(1)
    expect(dump.entries).toHaveLength(1)
  })

  it('отдаёт журнал в порядке записи', () => {
    const later = entry('2026-08-01', 15)
    const earlier = entry('2026-08-05', 5)

    const dump = buildDump({
      exportedAt: '2026-08-16T12:00:00Z',
      settings: null,
      seasons: [season],
      spheres: [sphere],
      tasks: [task],
      entries: [earlier, later],
    })

    // порядок по created_at, а не по дате события
    expect(dump.entries.map((e) => e.id)).toEqual([later.id, earlier.id])
  })

  it('не мутирует входные массивы', () => {
    const entries = [entry('2026-08-05', 5), entry('2026-08-01', 15)]
    const copy = [...entries]

    buildDump({
      exportedAt: '2026-08-16T12:00:00Z',
      settings: null,
      seasons: [season],
      spheres: [sphere],
      tasks: [task],
      entries,
    })

    expect(entries).toEqual(copy)
  })
})

describe('buildJournalRows', () => {
  it('подставляет названия вместо идентификаторов', () => {
    const rows = buildJournalRows({
      entries: [entry('2026-08-02', 15)],
      spheres: [sphere],
      tasks: [task],
      seasons: [season],
    })

    expect(rows[0]).toMatchObject({
      sphereName: 'Здоровье',
      taskTitle: 'Тренировка',
      seasonName: 'Сезон 1',
    })
  })

  it('у корректировки без задачи оставляет пустое название', () => {
    const rows = buildJournalRows({
      entries: [entry('2026-08-02', -20, { taskId: null, status: 'adjustment' })],
      spheres: [sphere],
      tasks: [task],
      seasons: [season],
    })

    expect(rows[0].taskTitle).toBe('')
  })

  it('не теряет записи удалённых из выборки сфер', () => {
    const rows = buildJournalRows({
      entries: [entry('2026-08-02', 15, { sphereId: 'unknown' })],
      spheres: [sphere],
      tasks: [task],
      seasons: [season],
    })

    expect(rows).toHaveLength(1)
    expect(rows[0].sphereName).toBe('')
  })

  it('сортирует по дате события, а внутри дня — по порядку записи', () => {
    const second = entry('2026-08-05', 5)
    const first = entry('2026-08-01', 15)
    const firstAgain = entry('2026-08-01', -15, { status: 'adjustment' })

    const rows = buildJournalRows({
      entries: [second, firstAgain, first],
      spheres: [sphere],
      tasks: [task],
      seasons: [season],
    })

    expect(rows.map((row) => row.entry.id)).toEqual([
      first.id,
      firstAgain.id,
      second.id,
    ])
  })
})

describe('JOURNAL_COLUMNS', () => {
  it('дают читаемую таблицу с русской подписью статуса и кодом', () => {
    const rows = buildJournalRows({
      entries: [entry('2026-08-02', 15)],
      spheres: [sphere],
      tasks: [task],
      seasons: [season],
    })

    const csv = toCsv(rows, JOURNAL_COLUMNS)
    const [header, line] = csv.split('\r\n')

    expect(header).toContain('Дата;Сфера;Событие;Статус;Статус (код);XP')
    expect(line).toContain('2026-08-02;Здоровье;Тренировка;сделано;full;15')
  })
})

describe('exportFileName', () => {
  it('включает дату, чтобы выгрузки не перетирали друг друга', () => {
    expect(exportFileName('json', '2026-08-16')).toBe('tracker-2026-08-16.json')
    expect(exportFileName('csv', '2026-08-16')).toBe('tracker-2026-08-16.csv')
  })
})
