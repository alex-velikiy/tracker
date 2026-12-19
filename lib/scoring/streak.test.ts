import { describe, expect, it } from 'vitest'

import {
  currentStreak,
  perfectDays,
  restDaysLeft,
  statusByTaskAndDate,
  streakInfo,
} from '@/lib/scoring/streak'
import type { Entry, EntryStatus } from '@/lib/types/domain'

const TODAY = '2026-08-16'
const TASK = 'task-1'
const OTHER = 'task-2'

let sequence = 0

function entry(
  date: string,
  status: EntryStatus,
  options: { taskId?: string; xpDelta?: number } = {},
): Entry {
  sequence += 1
  return {
    id: `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`,
    userId: '11111111-1111-4111-8111-111111111111',
    sphereId: '22222222-2222-4222-8222-222222222222',
    taskId: options.taskId ?? TASK,
    seasonId: '44444444-4444-4444-8444-444444444444',
    date,
    status,
    xpDelta: options.xpDelta ?? 0,
    note: null,
    createdAt: `2026-08-16T00:00:${String(sequence).padStart(2, '0')}Z`,
  }
}

function streakOf(entries: Entry[], createdDate = '2020-01-01') {
  return currentStreak({
    statuses: statusByTaskAndDate(entries),
    taskId: TASK,
    today: TODAY,
    createdDate,
  })
}

describe('currentStreak', () => {
  it('на пустом журнале равна нулю', () => {
    expect(streakOf([])).toBe(0)
  })

  it('считает подряд идущие выполненные дни', () => {
    const entries = [
      entry('2026-08-14', 'full'),
      entry('2026-08-15', 'full'),
      entry('2026-08-16', 'full'),
    ]

    expect(streakOf(entries)).toBe(3)
  })

  it('минимальная версия продолжает серию наравне с полной', () => {
    const entries = [
      entry('2026-08-14', 'full'),
      entry('2026-08-15', 'min'),
      entry('2026-08-16', 'full'),
    ]

    expect(streakOf(entries)).toBe(3)
  })

  it('rest-день продолжает серию', () => {
    const entries = [
      entry('2026-08-14', 'full'),
      entry('2026-08-15', 'rest'),
      entry('2026-08-16', 'full'),
    ]

    expect(streakOf(entries)).toBe(3)
  })

  it('один пропуск прощается: серия идёт дальше без этого дня', () => {
    const entries = [
      entry('2026-08-13', 'full'),
      entry('2026-08-14', 'missed'),
      entry('2026-08-15', 'full'),
      entry('2026-08-16', 'full'),
    ]

    expect(streakOf(entries)).toBe(3)
  })

  it('два пропуска подряд обнуляют', () => {
    const entries = [
      entry('2026-08-12', 'full'),
      entry('2026-08-13', 'missed'),
      entry('2026-08-14', 'missed'),
      entry('2026-08-15', 'full'),
      entry('2026-08-16', 'full'),
    ]

    expect(streakOf(entries)).toBe(2)
  })

  it('пропуски через день не рвут серию', () => {
    const entries = [
      entry('2026-08-12', 'full'),
      entry('2026-08-13', 'missed'),
      entry('2026-08-14', 'full'),
      entry('2026-08-15', 'missed'),
      entry('2026-08-16', 'full'),
    ]

    expect(streakOf(entries)).toBe(3)
  })

  it('неотмеченный сегодняшний день не рвёт серию', () => {
    // за сегодня записи ещё нет — день просто не прожит до конца
    const entries = [entry('2026-08-14', 'full'), entry('2026-08-15', 'full')]

    expect(streakOf(entries)).toBe(2)
  })

  it('снятая сегодня отметка тоже не рвёт серию', () => {
    const entries = [
      entry('2026-08-14', 'full'),
      entry('2026-08-15', 'full'),
      entry('2026-08-16', 'full'),
      entry('2026-08-16', 'cleared'),
    ]

    expect(streakOf(entries)).toBe(2)
  })

  it('пропуск вчера не обнуляет серию, сегодняшняя отметка её продолжает', () => {
    const entries = [
      entry('2026-08-14', 'full'),
      entry('2026-08-15', 'missed'),
      entry('2026-08-16', 'full'),
    ]

    expect(streakOf(entries)).toBe(2)
  })

  it('пропуск сразу после создания задачи не прощается', () => {
    const entries = [entry('2026-08-15', 'missed')]

    expect(streakOf(entries, '2026-08-15')).toBe(0)
  })

  it('дыра в журнале останавливает счёт', () => {
    const entries = [
      entry('2026-08-12', 'full'),
      // 13 и 14 августа записей нет
      entry('2026-08-15', 'full'),
      entry('2026-08-16', 'full'),
    ]

    expect(streakOf(entries)).toBe(2)
  })

  it('не уходит за дату создания задачи', () => {
    const entries = [
      entry('2026-08-14', 'full'),
      entry('2026-08-15', 'full'),
      entry('2026-08-16', 'full'),
    ]

    expect(streakOf(entries, '2026-08-15')).toBe(2)
  })

  it('после переотметки смотрит на последний статус', () => {
    const entries = [
      entry('2026-08-15', 'full'),
      entry('2026-08-15', 'adjustment', { xpDelta: -15 }),
      entry('2026-08-15', 'min'),
      entry('2026-08-16', 'full'),
    ]

    expect(streakOf(entries)).toBe(2)
  })

  it('не смешивает задачи', () => {
    const entries = [
      entry('2026-08-15', 'full'),
      entry('2026-08-16', 'full'),
      entry('2026-08-14', 'full', { taskId: OTHER }),
      entry('2026-08-15', 'missed', { taskId: OTHER }),
    ]

    expect(streakOf(entries)).toBe(2)
  })

  it('переходит через границу месяца', () => {
    const entries = [
      entry('2026-07-31', 'full'),
      entry('2026-08-01', 'full'),
      entry('2026-08-02', 'full'),
    ]

    expect(
      currentStreak({
        statuses: statusByTaskAndDate(entries),
        taskId: TASK,
        today: '2026-08-02',
        createdDate: '2020-01-01',
      }),
    ).toBe(3)
  })
})

describe('streakInfo', () => {
  const info = (entries: Entry[]) =>
    streakInfo({
      statuses: statusByTaskAndDate(entries),
      taskId: TASK,
      today: TODAY,
      createdDate: '2020-01-01',
    })

  it('считает пропуски подряд до вчера', () => {
    expect(info([entry('2026-08-15', 'missed')]).missedInRow).toBe(1)
    expect(
      info([entry('2026-08-14', 'missed'), entry('2026-08-15', 'missed')]).missedInRow,
    ).toBe(2)
    expect(info([entry('2026-08-15', 'full')]).missedInRow).toBe(0)
  })

  it('сегодняшний день в пропуски не входит', () => {
    expect(info([entry('2026-08-16', 'missed')]).missedInRow).toBe(0)
  })
})

describe('statusByTaskAndDate', () => {
  it('игнорирует корректировки и разовые события', () => {
    const entries = [
      entry('2026-08-16', 'adhoc', { xpDelta: -20 }),
      entry('2026-08-16', 'adjustment', { xpDelta: 5 }),
    ]

    expect(statusByTaskAndDate(entries).size).toBe(0)
  })
})

describe('restDaysLeft', () => {
  const args = { taskId: TASK, restDaysPerWeek: 2, today: TODAY }

  it('на неизрасходованной неделе показывает полный лимит', () => {
    expect(restDaysLeft({ ...args, entries: [] })).toEqual({
      limit: 2,
      used: 0,
      left: 2,
    })
  })

  it('считает потраченные на этой неделе', () => {
    // неделя 10-16 августа 2026
    const entries = [entry('2026-08-11', 'rest'), entry('2026-08-13', 'rest')]

    expect(restDaysLeft({ ...args, entries })).toEqual({
      limit: 2,
      used: 2,
      left: 0,
    })
  })

  it('не считает rest-дни прошлой недели', () => {
    const entries = [entry('2026-08-09', 'rest'), entry('2026-08-11', 'rest')]

    expect(restDaysLeft({ ...args, entries }).used).toBe(1)
  })

  it('не считает rest-дни другой задачи', () => {
    const entries = [entry('2026-08-11', 'rest', { taskId: OTHER })]

    expect(restDaysLeft({ ...args, entries }).used).toBe(0)
  })

  it('при выключенных rest-днях остаток нулевой', () => {
    expect(
      restDaysLeft({ ...args, restDaysPerWeek: 0, entries: [] }),
    ).toEqual({ limit: 0, used: 0, left: 0 })
  })
})

describe('perfectDays', () => {
  const A = 'task-a'
  const B = 'task-b'
  const tasks = [
    { id: A, createdDate: '2026-08-01' },
    { id: B, createdDate: '2026-08-14' },
  ]
  // 16 августа 2026 — воскресенье, неделя с 10-го.
  const run = (entries: Entry[]) =>
    perfectDays({ statuses: statusByTaskAndDate(entries), tasks, today: TODAY })

  it('считает дни, где отмечены все привычки, включая минимум и rest', () => {
    const entries = [
      entry('2026-08-12', 'full', { taskId: A }), // B ещё не создана — день идеальный
      entry('2026-08-14', 'full', { taskId: A }),
      entry('2026-08-14', 'min', { taskId: B }),
      entry('2026-08-15', 'full', { taskId: A }),
      entry('2026-08-15', 'rest', { taskId: B }),
      entry('2026-08-16', 'full', { taskId: A }),
    ]
    expect(run(entries)).toEqual({ thisWeek: 3, streak: 2 })
  })

  it('пропуск одной привычки делает день неидеальным', () => {
    const entries = [
      entry('2026-08-15', 'full', { taskId: A }),
      entry('2026-08-15', 'missed', { taskId: B }),
      entry('2026-08-16', 'full', { taskId: A }),
      entry('2026-08-16', 'full', { taskId: B }),
    ]
    expect(run(entries)).toEqual({ thisWeek: 1, streak: 1 })
  })

  it('без привычек — нули', () => {
    expect(perfectDays({ statuses: new Map(), tasks: [], today: TODAY })).toEqual({ thisWeek: 0, streak: 0 })
  })
})
