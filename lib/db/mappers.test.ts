import { describe, expect, it } from 'vitest'

import { toEntry, toSphere, toTask } from '@/lib/db/mappers'
import { entrySchema, sphereSchema, taskSchema } from '@/lib/types/domain'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const SPHERE_ID = '22222222-2222-4222-8222-222222222222'
const TASK_ID = '33333333-3333-4333-8333-333333333333'
const SEASON_ID = '44444444-4444-4444-8444-444444444444'
const ENTRY_ID = '55555555-5555-4555-8555-555555555555'

describe('мапперы БД → домен', () => {
  it('переносит все поля сферы и проходит доменную схему', () => {
    const sphere = toSphere({
      id: SPHERE_ID,
      user_id: USER_ID,
      name: 'Здоровье',
      color: '#3b82f6',
      sort_order: 0,
      xp_per_level: 100,
      level_growth_percent: 20,
      hp_floor: -50,
      is_active: true,
      created_at: '2026-08-15T00:00:00Z',
      archived_at: null,
    })

    expect(sphere.xpPerLevel).toBe(100)
    expect(sphere.hpFloor).toBe(-50)
    expect(() => sphereSchema.parse(sphere)).not.toThrow()
  })

  it('сохраняет xp_full и xp_miss как независимые значения', () => {
    const task = toTask({
      id: TASK_ID,
      user_id: USER_ID,
      sphere_id: SPHERE_ID,
      title: 'Тренировка',
      notes: null,
      kind: 'daily',
      xp_full: 15,
      xp_min: 5,
      // штраф не выводится из награды — асимметрия намеренная
      xp_miss: -5,
      xp_value: null,
      daily_cap: null,
      rest_days_per_week: 1,
      is_active: true,
      created_date: '2026-08-15',
      created_at: '2026-08-15T00:00:00Z',
      archived_at: null,
    })

    expect(task.xpFull).toBe(15)
    expect(task.xpMiss).toBe(-5)
    expect(task.xpMin).toBe(5)
    expect(() => taskSchema.parse(task)).not.toThrow()
  })

  it('допускает запись журнала без задачи для ручной корректировки', () => {
    const entry = toEntry({
      id: ENTRY_ID,
      user_id: USER_ID,
      sphere_id: SPHERE_ID,
      task_id: null,
      season_id: SEASON_ID,
      date: '2026-08-15',
      status: 'adjustment',
      xp_delta: -20,
      note: 'Отметил не ту задачу',
      created_at: '2026-08-15T00:00:00Z',
    })

    expect(entry.taskId).toBeNull()
    expect(entry.status).toBe('adjustment')
    expect(() => entrySchema.parse(entry)).not.toThrow()
  })
})
