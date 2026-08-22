import type { Database } from '@/lib/supabase/database.types'
import type {
  Entry,
  Season,
  Sphere,
  Task,
  UserSettings,
} from '@/lib/types/domain'

/**
 * Единственный слой преобразования snake_case (БД) ↔ camelCase (TypeScript).
 * Нигде больше поля вида `xp_per_level` появляться не должны.
 */

type Tables = Database['public']['Tables']

type SphereRow = Tables['spheres']['Row']
type TaskRow = Tables['tasks']['Row']
type EntryRow = Tables['entries']['Row']
type SeasonRow = Tables['seasons']['Row']
type UserSettingsRow = Tables['user_settings']['Row']

export function toSphere(row: SphereRow): Sphere {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    color: row.color,
    sortOrder: row.sort_order,
    xpPerLevel: row.xp_per_level,
    levelGrowthPercent: row.level_growth_percent,
    hpFloor: row.hp_floor,
    isActive: row.is_active,
    createdAt: row.created_at,
    archivedAt: row.archived_at,
  }
}

export function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    userId: row.user_id,
    sphereId: row.sphere_id,
    title: row.title,
    notes: row.notes,
    kind: row.kind,
    xpFull: row.xp_full,
    xpMin: row.xp_min,
    xpMiss: row.xp_miss,
    xpValue: row.xp_value,
    dailyCap: row.daily_cap,
    restDaysPerWeek: row.rest_days_per_week,
    isActive: row.is_active,
    createdDate: row.created_date,
    createdAt: row.created_at,
    archivedAt: row.archived_at,
  }
}

export function toEntry(row: EntryRow): Entry {
  return {
    id: row.id,
    userId: row.user_id,
    sphereId: row.sphere_id,
    taskId: row.task_id,
    seasonId: row.season_id,
    date: row.date,
    status: row.status,
    xpDelta: row.xp_delta,
    note: row.note,
    createdAt: row.created_at,
  }
}

export function toSeason(row: SeasonRow): Season {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    startDate: row.start_date,
    lengthDays: row.length_days,
    endedAt: row.ended_at,
    createdAt: row.created_at,
  }
}

export function toUserSettings(row: UserSettingsRow): UserSettings {
  return {
    userId: row.user_id,
    timezone: row.timezone,
    dayCutoffHour: row.day_cutoff_hour,
    lastProcessedDate: row.last_processed_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}
