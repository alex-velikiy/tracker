import { describe, expect, it } from 'vitest'

import {
  localDate,
  sleepHours,
  syncIsStale,
  syncStart,
  tokenNeedsRefresh,
  whoopValues,
  type WhoopCycle,
  type WhoopRecovery,
  type WhoopSleep,
} from '@/lib/whoop/transform'

const TZ = 'Asia/Almaty'
const HOUR = 3_600_000

function sleep(overrides: Partial<WhoopSleep> = {}): WhoopSleep {
  return {
    id: 'sleep-1',
    // 23:30 → 07:10 по Алматы (UTC+5)
    start: '2026-12-12T18:30:00.000Z',
    end: '2026-12-13T02:10:00.000Z',
    nap: false,
    score_state: 'SCORED',
    score: {
      stage_summary: {
        total_in_bed_time_milli: 8 * HOUR,
        total_awake_time_milli: 0.5 * HOUR,
        total_no_data_time_milli: 0,
      },
    },
    ...overrides,
  }
}

describe('localDate', () => {
  it('берёт дату в таймзоне пользователя', () => {
    expect(localDate('2026-12-12T20:00:00.000Z', TZ)).toBe('2026-12-13')
    expect(localDate('2026-12-12T18:00:00.000Z', TZ)).toBe('2026-12-12')
  })
})

describe('sleepHours', () => {
  it('вычитает бодрствование и пропуски', () => {
    expect(sleepHours(sleep())).toBe(7.5)
  })

  it('без оценки — null', () => {
    expect(sleepHours(sleep({ score: null }))).toBeNull()
  })
})

describe('whoopValues', () => {
  const recovery: WhoopRecovery = {
    cycle_id: 1,
    sleep_id: 'sleep-1',
    created_at: '2026-12-13T02:30:00.000Z',
    score_state: 'SCORED',
    score: { recovery_score: 66.4, resting_heart_rate: 52.2, hrv_rmssd_milli: 61.27 },
  }
  const cycle: WhoopCycle = {
    id: 1,
    start: '2026-12-13T02:10:00.000Z',
    end: null,
    score_state: 'SCORED',
    score: { strain: 9.87 },
  }

  it('раскладывает сон, восстановление и нагрузку по дню пробуждения', () => {
    expect(
      whoopValues({ sleeps: [sleep()], recoveries: [recovery], cycles: [cycle], timezone: TZ }),
    ).toEqual([
      { key: 'hrv', date: '2026-12-13', value: 61.3 },
      { key: 'recovery', date: '2026-12-13', value: 66 },
      { key: 'resting_hr', date: '2026-12-13', value: 52 },
      { key: 'sleep_hours', date: '2026-12-13', value: 7.5 },
      { key: 'strain', date: '2026-12-13', value: 9.9 },
    ])
  })

  it('не считает дневной сон и неоценённые записи', () => {
    const nap = sleep({ id: 'nap', nap: true, end: '2026-12-13T09:00:00.000Z' })
    const pending = sleep({ id: 'p', score_state: 'PENDING_SCORE' })
    const values = whoopValues({
      sleeps: [nap, pending],
      recoveries: [{ ...recovery, score_state: 'PENDING_SCORE' }],
      cycles: [{ ...cycle, score_state: 'UNSCORABLE' }],
      timezone: TZ,
    })
    expect(values).toEqual([])
  })

  it('складывает разбитую ночь', () => {
    const first = sleep({ id: 'a' })
    const second = sleep({
      id: 'b',
      end: '2026-12-13T04:00:00.000Z',
      score: { stage_summary: { total_in_bed_time_milli: HOUR } },
    })
    const values = whoopValues({ sleeps: [first, second], recoveries: [], cycles: [], timezone: TZ })
    expect(values).toEqual([{ key: 'sleep_hours', date: '2026-12-13', value: 8.5 }])
  })

  it('без найденного сна датирует восстановление моментом записи', () => {
    const values = whoopValues({
      sleeps: [],
      recoveries: [{ ...recovery, sleep_id: 'other', score: { recovery_score: 80 } }],
      cycles: [],
      timezone: TZ,
    })
    expect(values).toEqual([{ key: 'recovery', date: '2026-12-13', value: 80 }])
  })
})

describe('токен и окно синхронизации', () => {
  const now = new Date('2026-12-13T10:00:00.000Z')

  it('обновляет токен заранее', () => {
    expect(tokenNeedsRefresh('2026-12-13T10:03:00.000Z', now)).toBe(true)
    expect(tokenNeedsRefresh('2026-12-13T11:00:00.000Z', now)).toBe(false)
  })

  it('первая синхронизация берёт 90 дней, следующие — с запасом в 3 дня', () => {
    expect(syncStart(null, now).toISOString()).toBe('2026-09-14T10:00:00.000Z')
    expect(syncStart('2026-12-12T10:00:00.000Z', now).toISOString()).toBe('2026-12-09T10:00:00.000Z')
    expect(syncStart('2026-01-01T00:00:00.000Z', now).toISOString()).toBe('2026-09-14T10:00:00.000Z')
  })

  it('считает синхронизацию устаревшей через 3 часа', () => {
    expect(syncIsStale(null, now)).toBe(true)
    expect(syncIsStale('2026-12-13T08:00:00.000Z', now)).toBe(false)
    expect(syncIsStale('2026-12-13T06:00:00.000Z', now)).toBe(true)
  })
})
