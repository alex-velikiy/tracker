import { describe, expect, it } from 'vitest'

import {
  planDayClosing,
  type ClosingEntry,
  type ClosingTask,
} from '@/lib/scoring/day-closing'

const SPHERE = '22222222-2222-4222-8222-222222222222'

function task(overrides: Partial<ClosingTask> = {}): ClosingTask {
  return {
    id: 'task-1',
    sphereId: SPHERE,
    createdDate: '2020-01-01',
    xpMiss: -5,
    restDaysPerWeek: 0,
    ...overrides,
  }
}

function plan(input: {
  today: string
  lastProcessedDate: string | null
  tasks?: ClosingTask[]
  entries?: ClosingEntry[]
}) {
  return planDayClosing({
    today: input.today,
    lastProcessedDate: input.lastProcessedDate,
    tasks: input.tasks ?? [task()],
    entries: input.entries ?? [],
  })
}

describe('первый запуск', () => {
  it('не штрафует за прошлое', () => {
    const result = plan({ today: '2026-08-16', lastProcessedDate: null })

    expect(result.isFirstRun).toBe(true)
    expect(result.entries).toEqual([])
    // прошлое считается закрытым, начиная со вчера
    expect(result.lastProcessedDate).toBe('2026-08-15')
  })
})

describe('разрывы', () => {
  it('разрыв в 3 дня даёт ровно 3 записи', () => {
    const result = plan({ today: '2026-08-16', lastProcessedDate: '2026-08-12' })

    expect(result.entries).toHaveLength(3)
    expect(result.entries.map((e) => e.date)).toEqual([
      '2026-08-13',
      '2026-08-14',
      '2026-08-15',
    ])
    expect(result.daysClosed).toBe(3)
  })

  it('пишет отдельную запись за каждый день, а не один общий минус', () => {
    const result = plan({ today: '2026-08-16', lastProcessedDate: '2026-08-12' })

    expect(result.entries.every((e) => e.status === 'missed')).toBe(true)
    expect(result.entries.every((e) => e.xpDelta === -5)).toBe(true)
  })

  it('текущий день не закрывает', () => {
    const result = plan({ today: '2026-08-16', lastProcessedDate: '2026-08-15' })

    expect(result.entries).toEqual([])
    expect(result.lastProcessedDate).toBe('2026-08-15')
  })

  it('повторный вызов в тот же день не создаёт дубликатов', () => {
    const first = plan({ today: '2026-08-16', lastProcessedDate: '2026-08-13' })
    expect(first.entries).toHaveLength(2)

    const second = plan({
      today: '2026-08-16',
      lastProcessedDate: first.lastProcessedDate,
      entries: first.entries.map((e) => ({
        taskId: e.taskId,
        date: e.date,
        status: e.status,
      })),
    })

    expect(second.entries).toEqual([])
  })

  it('не трогает дни, за которые уже есть отметка', () => {
    const result = plan({
      today: '2026-08-16',
      lastProcessedDate: '2026-08-12',
      entries: [{ taskId: 'task-1', date: '2026-08-14', status: 'full' }],
    })

    expect(result.entries.map((e) => e.date)).toEqual(['2026-08-13', '2026-08-15'])
  })

  it('штрафует день, с которого отметку сняли', () => {
    // cleared — это «отметки нет», а не «день закрыт»
    const result = plan({
      today: '2026-08-16',
      lastProcessedDate: '2026-08-14',
      entries: [{ taskId: 'task-1', date: '2026-08-15', status: 'cleared' }],
    })

    expect(result.entries).toHaveLength(1)
    expect(result.entries[0]).toMatchObject({ date: '2026-08-15', status: 'missed' })
  })
})

describe('возраст задачи', () => {
  it('задача, созданная вчера, не штрафуется за позавчера', () => {
    const result = plan({
      today: '2026-08-16',
      lastProcessedDate: '2026-08-12',
      tasks: [task({ createdDate: '2026-08-15' })],
    })

    expect(result.entries.map((e) => e.date)).toEqual(['2026-08-15'])
  })

  it('день создания задачи уже штрафуется', () => {
    const result = plan({
      today: '2026-08-16',
      lastProcessedDate: '2026-08-13',
      tasks: [task({ createdDate: '2026-08-14' })],
    })

    expect(result.entries.map((e) => e.date)).toEqual(['2026-08-14', '2026-08-15'])
  })
})

describe('границы календаря', () => {
  it('31.01 → 01.02', () => {
    const result = plan({ today: '2026-02-02', lastProcessedDate: '2026-01-30' })

    expect(result.entries.map((e) => e.date)).toEqual(['2026-01-31', '2026-02-01'])
  })

  it('31.12 → 01.01', () => {
    const result = plan({ today: '2027-01-02', lastProcessedDate: '2026-12-30' })

    expect(result.entries.map((e) => e.date)).toEqual(['2026-12-31', '2027-01-01'])
  })

  it('28.02 в високосный год: 29-е не пропускается', () => {
    const result = plan({ today: '2028-03-01', lastProcessedDate: '2028-02-27' })

    expect(result.entries.map((e) => e.date)).toEqual(['2028-02-28', '2028-02-29'])
  })

  it('28.02 в невисокосный год: сразу 1 марта', () => {
    const result = plan({ today: '2026-03-02', lastProcessedDate: '2026-02-27' })

    expect(result.entries.map((e) => e.date)).toEqual(['2026-02-28', '2026-03-01'])
  })
})

describe('смена таймзоны', () => {
  it('не переначисляет прошлое, если today уехал назад', () => {
    // Пользователь улетел на запад, и его «сегодня» стало вчерашним днём
    const result = plan({ today: '2026-08-15', lastProcessedDate: '2026-08-15' })

    expect(result.entries).toEqual([])
    // last_processed_date не откатывается назад
    expect(result.lastProcessedDate).toBe('2026-08-15')
  })

  it('не откатывает счётчик даже при большом сдвиге назад', () => {
    const result = plan({ today: '2026-08-10', lastProcessedDate: '2026-08-15' })

    expect(result.entries).toEqual([])
    expect(result.lastProcessedDate).toBe('2026-08-15')
  })
})

describe('rest-дни', () => {
  it('прощают пропуск без штрафа и без записи missed', () => {
    const result = plan({
      today: '2026-08-16',
      lastProcessedDate: '2026-08-14',
      tasks: [task({ restDaysPerWeek: 1 })],
    })

    expect(result.entries).toHaveLength(1)
    expect(result.entries[0]).toMatchObject({ status: 'rest', xpDelta: 0 })
  })

  it('расходуются по лимиту, дальше идёт штраф', () => {
    // 10-16 августа 2026: понедельник 10-е, воскресенье 16-е
    const result = plan({
      today: '2026-08-16',
      lastProcessedDate: '2026-08-11',
      tasks: [task({ restDaysPerWeek: 2 })],
    })

    expect(result.entries.map((e) => e.status)).toEqual([
      'rest',
      'rest',
      'missed',
      'missed',
    ])
  })

  it('счётчик сбрасывается в понедельник', () => {
    // 16 августа 2026 — воскресенье, 17-е — понедельник новой недели
    const result = plan({
      today: '2026-08-19',
      lastProcessedDate: '2026-08-15',
      tasks: [task({ restDaysPerWeek: 1 })],
    })

    const byDate = new Map(result.entries.map((e) => [e.date, e.status]))
    // воскресенье прошлой недели — первый rest этой недели
    expect(byDate.get('2026-08-16')).toBe('rest')
    // понедельник — счётчик обнулился, снова rest
    expect(byDate.get('2026-08-17')).toBe('rest')
    // вторник — лимит на новой неделе исчерпан
    expect(byDate.get('2026-08-18')).toBe('missed')
  })

  it('учитывает rest-дни, уже потраченные на этой неделе', () => {
    const result = plan({
      today: '2026-08-16',
      lastProcessedDate: '2026-08-14',
      tasks: [task({ restDaysPerWeek: 1 })],
      // понедельник той же недели уже израсходован
      entries: [{ taskId: 'task-1', date: '2026-08-10', status: 'rest' }],
    })

    expect(result.entries[0]).toMatchObject({ status: 'missed', xpDelta: -5 })
  })
})

describe('несколько задач', () => {
  it('закрывает каждую задачу отдельно', () => {
    const result = plan({
      today: '2026-08-16',
      lastProcessedDate: '2026-08-14',
      tasks: [
        task({ id: 'a', xpMiss: -5 }),
        task({ id: 'b', xpMiss: -20, restDaysPerWeek: 1 }),
      ],
    })

    expect(result.entries).toHaveLength(2)
    expect(result.entries.find((e) => e.taskId === 'a')).toMatchObject({
      status: 'missed',
      xpDelta: -5,
    })
    expect(result.entries.find((e) => e.taskId === 'b')).toMatchObject({
      status: 'rest',
      xpDelta: 0,
    })
  })

  it('rest-дни считаются по каждой задаче независимо', () => {
    const result = plan({
      today: '2026-08-16',
      lastProcessedDate: '2026-08-13',
      tasks: [task({ id: 'a', restDaysPerWeek: 1 }), task({ id: 'b', restDaysPerWeek: 1 })],
    })

    const forA = result.entries.filter((e) => e.taskId === 'a').map((e) => e.status)
    const forB = result.entries.filter((e) => e.taskId === 'b').map((e) => e.status)

    expect(forA).toEqual(['rest', 'missed'])
    expect(forB).toEqual(['rest', 'missed'])
  })

  it('без задач ничего не пишет, но счётчик двигает', () => {
    const result = plan({
      today: '2026-08-16',
      lastProcessedDate: '2026-08-12',
      tasks: [],
    })

    expect(result.entries).toEqual([])
    expect(result.lastProcessedDate).toBe('2026-08-15')
  })
})

describe('предохранитель от патологического разрыва', () => {
  it('не разворачивает многолетний разрыв в бесконечный проход', () => {
    const result = plan({ today: '2026-08-16', lastProcessedDate: '2015-01-01' })

    expect(result.entries.length).toBeLessThanOrEqual(400)
    expect(result.lastProcessedDate).toBe('2026-08-15')
    // подрезается начало: свежие дни сохраняются
    expect(result.entries.at(-1)?.date).toBe('2026-08-15')
  })
})
