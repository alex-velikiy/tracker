import type { CsvColumn } from '@/lib/export/csv'
import { STATUS_LABELS } from '@/lib/format/status'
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
 * Сборка выгрузки. Чистые функции: маршруты только читают из БД и отдают
 * результат этих функций.
 */

export const EXPORT_VERSION = 1

export type ExportDump = {
  /** Версия формата: понадобится, если однажды будет импорт. */
  version: number
  exportedAt: string
  settings: UserSettings | null
  seasons: Season[]
  spheres: Sphere[]
  tasks: Task[]
  entries: Entry[]
  /** Показатели, их замеры и книги с вкладки «Обзор». */
  metrics: Metric[]
  metricValues: MetricValue[]
  books: Book[]
  /** Цели и пункты плана, включая архив. */
  goals: Goal[]
  planItems: PlanItem[]
  /** Программа тренировок (включая прошлые версии) и записанные подходы. */
  workoutDays: WorkoutDay[]
  workoutExercises: WorkoutExercise[]
  workoutSets: WorkoutSet[]
  weeklyReviews: WeeklyReview[]
  /** Дневник, вместе с убранными записями. */
  diary: DiaryEntry[]
  /** Финансы: места, валюты и монеты в них, снимки сумм, доход и расход. */
  financeAccounts: FinanceAccount[]
  financeHoldings: FinanceHolding[]
  financeBalances: FinanceBalance[]
  financeFlows: FinanceFlow[]
}

export function buildDump(input: {
  exportedAt: string
  settings: UserSettings | null
  seasons: readonly Season[]
  spheres: readonly Sphere[]
  tasks: readonly Task[]
  entries: readonly Entry[]
  metrics?: readonly Metric[]
  metricValues?: readonly MetricValue[]
  books?: readonly Book[]
  goals?: readonly Goal[]
  planItems?: readonly PlanItem[]
  workoutDays?: readonly WorkoutDay[]
  workoutExercises?: readonly WorkoutExercise[]
  workoutSets?: readonly WorkoutSet[]
  weeklyReviews?: readonly WeeklyReview[]
  diary?: readonly DiaryEntry[]
  financeAccounts?: readonly FinanceAccount[]
  financeHoldings?: readonly FinanceHolding[]
  financeBalances?: readonly FinanceBalance[]
  financeFlows?: readonly FinanceFlow[]
}): ExportDump {
  return {
    version: EXPORT_VERSION,
    exportedAt: input.exportedAt,
    settings: input.settings,
    // Журнал — единственный источник правды по XP, поэтому выгружается целиком
    // и в том же порядке, в каком писался.
    seasons: [...input.seasons],
    spheres: [...input.spheres],
    tasks: [...input.tasks],
    entries: [...input.entries].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    metrics: [...(input.metrics ?? [])],
    metricValues: [...(input.metricValues ?? [])].sort((a, b) => a.date.localeCompare(b.date)),
    books: [...(input.books ?? [])],
    goals: [...(input.goals ?? [])],
    planItems: [...(input.planItems ?? [])],
    workoutDays: [...(input.workoutDays ?? [])],
    workoutExercises: [...(input.workoutExercises ?? [])],
    workoutSets: [...(input.workoutSets ?? [])].sort((a, b) => a.date.localeCompare(b.date)),
    weeklyReviews: [...(input.weeklyReviews ?? [])].sort((a, b) => a.weekStart.localeCompare(b.weekStart)),
    diary: [...(input.diary ?? [])].sort((a, b) => a.date.localeCompare(b.date)),
    financeAccounts: [...(input.financeAccounts ?? [])],
    financeHoldings: [...(input.financeHoldings ?? [])],
    financeBalances: [...(input.financeBalances ?? [])].sort((a, b) => a.date.localeCompare(b.date)),
    financeFlows: [...(input.financeFlows ?? [])].sort((a, b) => a.date.localeCompare(b.date)),
  }
}

export type JournalRow = {
  entry: Entry
  sphereName: string
  taskTitle: string
  seasonName: string
}

/** Журнал с подставленными названиями: CSV читают глазами, а не по id. */
export function buildJournalRows(input: {
  entries: readonly Entry[]
  spheres: readonly Sphere[]
  tasks: readonly Task[]
  seasons: readonly Season[]
}): JournalRow[] {
  const sphereById = new Map(input.spheres.map((sphere) => [sphere.id, sphere]))
  const taskById = new Map(input.tasks.map((task) => [task.id, task]))
  const seasonById = new Map(input.seasons.map((season) => [season.id, season]))

  return [...input.entries]
    .sort((a, b) => {
      const byDate = a.date.localeCompare(b.date)
      return byDate !== 0 ? byDate : a.createdAt.localeCompare(b.createdAt)
    })
    .map((entry) => ({
      entry,
      sphereName: sphereById.get(entry.sphereId)?.name ?? '',
      taskTitle: entry.taskId ? (taskById.get(entry.taskId)?.title ?? '') : '',
      seasonName: seasonById.get(entry.seasonId)?.name ?? '',
    }))
}

export const JOURNAL_COLUMNS: readonly CsvColumn<JournalRow>[] = [
  { key: 'date', header: 'Дата', value: (row) => row.entry.date },
  { key: 'sphere', header: 'Сфера', value: (row) => row.sphereName },
  { key: 'task', header: 'Событие', value: (row) => row.taskTitle },
  { key: 'status', header: 'Статус', value: (row) => STATUS_LABELS[row.entry.status] },
  { key: 'statusCode', header: 'Статус (код)', value: (row) => row.entry.status },
  { key: 'xp', header: 'XP', value: (row) => row.entry.xpDelta },
  { key: 'season', header: 'Сезон', value: (row) => row.seasonName },
  { key: 'note', header: 'Заметка', value: (row) => row.entry.note },
  { key: 'createdAt', header: 'Записано', value: (row) => row.entry.createdAt },
]

/** Имя файла с датой — чтобы выгрузки не перетирали друг друга в загрузках. */
export function exportFileName(extension: 'json' | 'csv', date: string): string {
  return `tracker-${date}.${extension}`
}
