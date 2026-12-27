import { describe, expect, it } from 'vitest'

import { eventReport, habitReport, metricReport, periodOf, planReport, previousPeriod, xpReport } from '@/lib/mcp/history'
import { EVENT_UNDO_NOTE } from '@/lib/scoring/events'
import type { Entry, EntryStatus, Metric, MetricValue, PlanItem, Task } from '@/lib/types/domain'

const today = '2026-12-27' // воскресенье
const task = (id: string, extra: Partial<Task> = {}): Task => ({
  id, userId: 'u', sphereId: 's', title: id, notes: null, kind: 'daily', xpFull: 10, xpMin: 5, xpMiss: -5, xpValue: null,
  dailyCap: null, restDaysPerWeek: 0, isActive: true, createdDate: '2026-12-01', createdAt: '', archivedAt: null, ...extra,
})
let order = 0
const entry = (taskId: string, date: string, status: EntryStatus, xpDelta = 0, note: string | null = null): Entry => ({
  id: `${++order}`, userId: 'u', sphereId: 's', taskId, seasonId: 'z', date, status, xpDelta, note,
  createdAt: `${date}T00:00:${String(order % 60).padStart(2, '0')}Z`,
})
const sphereNames = new Map([['s', 'Тело']])
const week = periodOf({ today })

describe('период', () => {
  it('по умолчанию 7 дней по сегодня, прошлый — столько же перед ним', () => {
    expect(week).toEqual({ from: '2026-12-21', to: today, days: 7 })
    expect(previousPeriod(week)).toEqual({ from: '2026-12-14', to: '2026-12-20', days: 7 })
  })

  it('будущее обрезается', () => {
    expect(periodOf({ from: '2026-12-26', to: '2027-01-10', today })).toEqual({ from: '2026-12-26', to: today, days: 2 })
  })
})

describe('привычки за период', () => {
  const entries = [
    entry('run', '2026-12-14', 'full', 10),
    entry('run', '2026-12-21', 'full', 10),
    entry('run', '2026-12-22', 'min', 5),
    entry('run', '2026-12-23', 'rest'),
    entry('run', '2026-12-24', 'missed', -5),
    entry('candy', '2026-12-22', 'adhoc', -10),
    entry('candy', '2026-12-22', 'adhoc', -10),
    entry('candy', '2026-12-22', 'adjustment', 10, EVENT_UNDO_NOTE),
  ]
  const tasks = [task('run'), task('candy', { kind: 'adhoc', xpValue: -10 })]
  const report = habitReport({ entries, tasks, sphereNames, period: week, today })

  it('отдых и сегодня не считаются пропуском, прошлый период рядом', () => {
    // 21 сделано, 22 минимум, 23 отдых, 24–26 пропуски, 27 ещё идёт
    expect(report.habits[0]).toMatchObject({ full: 1, min: 1, rest: 1, missed: 3, percent: 40, previousPercent: 14, missedInRowNow: 3 })
    expect(report).toMatchObject({ percent: 40, previousPercent: 14, allDoneDays: 2, emptyDays: 3 })
  })

  it('каждый день отдельно, отменённое событие не считается', () => {
    const day = report.days?.find((item) => item.date === '2026-12-22')
    expect(day).toMatchObject({ weekday: 'Вт', done: [], min: ['run'], events: ['candy'], xp: -5 })
    expect(report.byWeekday[0]).toEqual({ day: 'Пн', percent: 100 })
  })

  it('события и XP', () => {
    expect(eventReport({ entries, tasks, period: week })).toEqual([{ title: 'candy', times: 1, previousTimes: 0, xp: -10 }])
    expect(xpReport({ entries, sphereNames, period: week })).toEqual({
      total: 0, previousTotal: 10, bySphere: [{ sphere: 'Тело', xp: 0 }],
    })
  })

  it('дни, когда привычка лежала в архиве, не пропуски', () => {
    const [run] = habitReport({ entries, tasks: [task('run')], sphereNames, period: week, today, closedThrough: '2026-12-25' }).habits
    // 25 закрыт без записи — не ждали; 24 пропуск, 26 ещё не закрыт
    expect(run).toMatchObject({ missed: 2, percent: 50, missedInRowNow: 2 })
  })

  it('длинный период — по неделям', () => {
    const long = habitReport({ entries, tasks, sphereNames, today, period: periodOf({ from: '2026-11-20', today }) })
    expect(long.days).toBeUndefined()
    expect(long.weeks?.at(-1)).toMatchObject({ from: '2026-12-21', to: today, percent: 40, xp: 0 })
  })

  it('архивная привычка считается до дня архива и пропадает без данных', () => {
    const archived = task('run', { archivedAt: '2026-12-24T10:00:00Z' })
    const [habit] = habitReport({ entries, tasks: [archived], sphereNames, period: week, today }).habits
    expect(habit).toMatchObject({ archived: true, missed: 0, percent: 100 })
    const gone = task('old', { archivedAt: '2026-12-10T10:00:00Z' })
    expect(habitReport({ entries, tasks: [gone], sphereNames, period: week, today }).habits).toEqual([])
  })
})

describe('показатели и план', () => {
  it('сравнение средних и изменение', () => {
    const metric = { id: 'w', name: 'Вес', unit: 'кг', targetValue: 80, targetDate: null, higherIsBetter: true } as Metric
    const value = (date: string, amount: number) => ({ metricId: 'w', date, value: amount }) as MetricValue
    const values = [value('2026-12-26', 73.1), value('2026-12-15', 72), value('2026-12-21', 72.4)]
    expect(metricReport({ metrics: [metric], values, period: week })[0]).toMatchObject({
      filledDays: 2, change: 0.7, average: 72.75, previousAverage: 72, min: 72.4, max: 73.1,
    })
  })

  it('шаг недели входит, если его неделя пересекает период', () => {
    const item = (title: string, extra: Partial<PlanItem>) =>
      ({ id: title, title, scope: 'day', date: today, doneOn: null, archivedAt: null, ...extra }) as PlanItem
    const report = planReport({
      period: week,
      items: [
        item('сделал', { date: '2026-12-22', doneOn: '2026-12-23' }),
        item('шаг', { scope: 'week', date: '2026-12-21' }),
        item('прошлое', { date: '2026-12-10' }),
        item('убрано', { archivedAt: 'x' }),
      ],
    })
    expect(report).toMatchObject({ done: 1, total: 2, openItems: [{ title: 'шаг', step: true }] })
  })
})
