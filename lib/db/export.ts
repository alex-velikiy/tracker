import { listBooks } from '@/lib/db/books'
import { listDiary } from '@/lib/db/diary'
import { listFinanceAccounts, listFinanceBalances, listFinanceFlows, listFinanceHoldings } from '@/lib/db/finance'
import { toEntry } from '@/lib/db/mappers'
import { listAllMetricValues, listMetrics } from '@/lib/db/metrics'
import { listAllPlanItems, listGoals } from '@/lib/db/plan'
import { listSeasons } from '@/lib/db/seasons'
import { getUserSettings, listSpheres } from '@/lib/db/spheres'
import { listTasks } from '@/lib/db/tasks'
import { listWeeklyReviews } from '@/lib/db/review'
import { listAllWorkoutSets, listWorkoutProgram } from '@/lib/db/training'
import { fetchAllPages } from '@/lib/db/paginate'
import { createClient } from '@/lib/supabase/server'
import type {
  Book,
  DiaryEntry,
  Entry,
  FinanceAccount,
  FinanceBalance,
  FinanceFlow,
  FinanceHolding,
  Goal,
  Metric,
  MetricValue,
  PlanItem,
  Season,
  Sphere,
  Task,
  UserSettings,
  WorkoutDay,
  WorkoutExercise,
  WorkoutSet,
  WeeklyReview,
} from '@/lib/types/domain'

/**
 * Весь журнал целиком, без окон по датам: выгрузка обязана быть полной, иначе
 * это не выгрузка. RLS ограничивает выборку своими строками.
 */
async function listAllEntries(): Promise<Entry[]> {
  const supabase = await createClient()
  const rows = await fetchAllPages(
    (from, to) =>
      supabase
        .from('entries')
        .select('*')
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to),
    'Не удалось загрузить журнал',
  )

  return rows.map(toEntry)
}

export type ExportData = {
  settings: UserSettings | null
  seasons: Season[]
  spheres: Sphere[]
  tasks: Task[]
  entries: Entry[]
  metrics: Metric[]
  metricValues: MetricValue[]
  books: Book[]
  goals: Goal[]
  planItems: PlanItem[]
  workoutDays: WorkoutDay[]
  workoutExercises: WorkoutExercise[]
  workoutSets: WorkoutSet[]
  weeklyReviews: WeeklyReview[]
  diary: DiaryEntry[]
  financeAccounts: FinanceAccount[]
  financeHoldings: FinanceHolding[]
  financeBalances: FinanceBalance[]
  financeFlows: FinanceFlow[]
}

export async function loadExportData(): Promise<ExportData> {
  const [
    settings,
    seasons,
    spheres,
    tasks,
    entries,
    metrics,
    metricValues,
    books,
    goals,
    planItems,
    program,
    workoutSets,
    weeklyReviews,
    diary,
    financeAccounts,
    financeHoldings,
    financeBalances,
    financeFlows,
  ] = await Promise.all([
      getUserSettings(),
      listSeasons(),
      listSpheres(),
      listTasks(),
      listAllEntries(),
      listMetrics(),
      listAllMetricValues(),
      listBooks(),
      listGoals(),
      listAllPlanItems(),
      listWorkoutProgram(),
      listAllWorkoutSets(),
      listWeeklyReviews(1000),
      listDiary(),
      listFinanceAccounts(),
      listFinanceHoldings(),
      listFinanceBalances(),
      listFinanceFlows(),
    ])

  return {
    settings,
    seasons,
    spheres,
    tasks,
    entries,
    metrics,
    metricValues,
    books,
    goals,
    planItems,
    workoutDays: program.days,
    workoutExercises: program.exercises,
    workoutSets,
    weeklyReviews,
    diary,
    financeAccounts,
    financeHoldings,
    financeBalances,
    financeFlows,
  }
}
