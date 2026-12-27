import type { Database } from '@/lib/supabase/database.types'
import {
  bookStatusSchema,
  financeAccountKindSchema,
  financeFlowKindSchema,
  metricSourceSchema,
  planScopeSchema,
  type Book,
  type DiaryEntry,
  type Entry,
  type FinanceAccount,
  type FinanceBalance,
  type FinanceFlow,
  type FinanceHolding,
  type Goal,
  type Metric,
  type MetricValue,
  type PlanItem,
  type Season,
  type Sphere,
  type Task,
  type UserSettings,
  type WeeklyReview,
  type WorkoutDay,
  type WorkoutExercise,
  type WorkoutSet,
} from '@/lib/types/domain'

/**
 * Единственный слой преобразования snake_case (БД) ↔ camelCase (TypeScript).
 * Нигде больше поля вида `xp_per_level` появляться не должны.
 */

type Tables = Database['public']['Tables']

type SphereRow = Tables['spheres']['Row']
type DiaryEntryRow = Tables['diary_entries']['Row']
type WeeklyReviewRow = Tables['weekly_reviews']['Row']
type TaskRow = Tables['tasks']['Row']
type EntryRow = Tables['entries']['Row']
type SeasonRow = Tables['seasons']['Row']
type UserSettingsRow = Tables['user_settings']['Row']
type MetricRow = Tables['metrics']['Row']
type MetricValueRow = Tables['metric_values']['Row']
type BookRow = Tables['books']['Row']
type GoalRow = Tables['goals']['Row']
type PlanItemRow = Tables['plan_items']['Row']
type WorkoutDayRow = Tables['workout_days']['Row']
type WorkoutExerciseRow = Tables['workout_exercises']['Row']
type WorkoutSetRow = Tables['workout_sets']['Row']
type FinanceAccountRow = Tables['finance_accounts']['Row']
type FinanceHoldingRow = Tables['finance_holdings']['Row']
type FinanceBalanceRow = Tables['finance_balances']['Row']
type FinanceFlowRow = Tables['finance_flows']['Row']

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

/**
 * numeric из Postgres PostgREST отдаёт числом, но на всякий случай приводим:
 * строка «73.40» в графике превратилась бы в разрыв линии.
 */
function toNumberOrNull(value: number | string | null): number | null {
  if (value === null) return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function toMetric(row: MetricRow): Metric {
  const parsedSource = metricSourceSchema.safeParse(row.source)
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    unit: row.unit,
    color: row.color,
    sortOrder: row.sort_order,
    startValue: toNumberOrNull(row.start_value),
    startDate: row.start_date,
    targetValue: toNumberOrNull(row.target_value),
    targetDate: row.target_date,
    higherIsBetter: row.higher_is_better,
    quickEntry: row.quick_entry,
    source: parsedSource.success ? parsedSource.data : null,
    sourceKey: parsedSource.success ? row.source_key : null,
    createdAt: row.created_at,
    archivedAt: row.archived_at,
  }
}

export function toMetricValue(row: MetricValueRow): MetricValue {
  return {
    id: row.id,
    userId: row.user_id,
    metricId: row.metric_id,
    date: row.date,
    value: toNumberOrNull(row.value) ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toBook(row: BookRow): Book {
  // status в БД — text с CHECK; неизвестное значение не должно уронить экран
  const status = bookStatusSchema.safeParse(row.status)

  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    author: row.author,
    totalPages: row.total_pages,
    currentPage: row.current_page,
    status: status.success ? status.data : 'planned',
    startedOn: row.started_on,
    finishedOn: row.finished_on,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toGoal(row: GoalRow): Goal {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    why: row.why,
    metricId: row.metric_id,
    targetDate: row.target_date,
    sortOrder: row.sort_order,
    doneOn: row.done_on,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at,
  }
}

/**
 * Пункт плана. scope в БД — text с CHECK; незнакомое значение не должно уронить
 * экран, поэтому такой пункт считается задачей на день.
 */
export function toPlanItem(row: PlanItemRow): PlanItem {
  const scope = planScopeSchema.safeParse(row.scope)

  return {
    id: row.id,
    userId: row.user_id,
    goalId: row.goal_id,
    title: row.title,
    scope: scope.success ? scope.data : 'day',
    date: row.date,
    doneOn: row.done_on,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at,
  }
}

export function toWorkoutDay(row: WorkoutDayRow): WorkoutDay {
  return {
    id: row.id,
    userId: row.user_id,
    weekday: row.weekday,
    title: row.title,
    sortOrder: row.sort_order,
    archivedAt: row.archived_at,
  }
}

export function toWorkoutExercise(row: WorkoutExerciseRow): WorkoutExercise {
  return {
    id: row.id,
    userId: row.user_id,
    dayId: row.day_id,
    name: row.name,
    sets: row.sets,
    target: row.target,
    note: row.note,
    sortOrder: row.sort_order,
    archivedAt: row.archived_at,
  }
}

/** numeric приходит из PostgREST строкой или числом — toNumberOrNull приводит. */
export function toWorkoutSet(row: WorkoutSetRow): WorkoutSet {
  return {
    id: row.id,
    exerciseId: row.exercise_id,
    date: row.date,
    setNo: row.set_no,
    value: toNumberOrNull(row.value),
    weight: toNumberOrNull(row.weight),
    done: row.done,
  }
}

export function toWeeklyReview(row: WeeklyReviewRow): WeeklyReview {
  return {
    id: row.id,
    weekStart: row.week_start,
    wentWell: row.went_well,
    gotInWay: row.got_in_way,
    focus: row.focus,
    updatedAt: row.updated_at,
  }
}

export function toDiaryEntry(row: DiaryEntryRow): DiaryEntry {
  return {
    id: row.id,
    date: row.date,
    author: row.author === 'claude' ? 'claude' : 'me',
    body: row.body,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at,
  }
}

export function toFinanceAccount(row: FinanceAccountRow): FinanceAccount {
  const kind = financeAccountKindSchema.safeParse(row.kind)
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    kind: kind.success ? kind.data : 'other',
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    archivedAt: row.archived_at,
  }
}

export function toFinanceHolding(row: FinanceHoldingRow): FinanceHolding {
  return {
    id: row.id,
    userId: row.user_id,
    accountId: row.account_id,
    asset: row.asset,
    label: row.label,
    inWork: row.in_work,
    manualPriceUsd: toNumberOrNull(row.manual_price_usd),
    apr: toNumberOrNull(row.apr),
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    archivedAt: row.archived_at,
  }
}

export function toFinanceBalance(row: FinanceBalanceRow): FinanceBalance {
  return {
    id: row.id,
    userId: row.user_id,
    holdingId: row.holding_id,
    date: row.date,
    amount: toNumberOrNull(row.amount) ?? 0,
    usdValue: toNumberOrNull(row.usd_value),
    usdKzt: toNumberOrNull(row.usd_kzt),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toFinanceFlow(row: FinanceFlowRow): FinanceFlow {
  const kind = financeFlowKindSchema.safeParse(row.kind)
  return {
    id: row.id,
    userId: row.user_id,
    date: row.date,
    kind: kind.success ? kind.data : 'expense',
    category: row.category,
    amount: toNumberOrNull(row.amount) ?? 0,
    currency: row.currency,
    usdValue: toNumberOrNull(row.usd_value),
    usdKzt: toNumberOrNull(row.usd_kzt),
    createdAt: row.created_at,
    archivedAt: row.archived_at,
  }
}
