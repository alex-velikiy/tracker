import { z } from 'zod'

/**
 * Доменные типы в camelCase. В БД всё в snake_case; единственное место
 * преобразования — lib/db/mappers.ts (CLAUDE.md, раздел 9).
 *
 * Zod-схемы описывают правила, которые уже стоят CHECK-ограничениями в
 * миграциях. Дублирование намеренное: база — последний рубеж, форма должна
 * ловить ошибку раньше и по-русски.
 */

export const taskKindSchema = z.enum(['daily', 'adhoc'])
export type TaskKind = z.infer<typeof taskKindSchema>

export const entryStatusSchema = z.enum([
  'full',
  'min',
  'missed',
  'rest',
  'adhoc',
  'adjustment',
  // 'cleared' — отметку сняли: день снова не отмечен, начисленное обнулено
  'cleared',
])
export type EntryStatus = z.infer<typeof entryStatusSchema>

/** Дата без времени, в таймзоне пользователя: 'YYYY-MM-DD'. */
export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ожидается YYYY-MM-DD')

export const sphereSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  name: z.string().min(1),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  sortOrder: z.number().int(),
  xpPerLevel: z.number().int().positive(),
  levelGrowthPercent: z.number().int().min(0).max(200),
  hpFloor: z.number().int().max(0),
  isActive: z.boolean(),
  createdAt: z.string(),
  archivedAt: z.string().nullable(),
})
export type Sphere = z.infer<typeof sphereSchema>

export const taskSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  sphereId: z.uuid(),
  title: z.string().min(1),
  notes: z.string().nullable(),
  kind: taskKindSchema,
  xpFull: z.number().int().nullable(),
  xpMin: z.number().int().nullable(),
  xpMiss: z.number().int().nullable(),
  xpValue: z.number().int().nullable(),
  dailyCap: z.number().int().nullable(),
  restDaysPerWeek: z.number().int().min(0).max(7),
  isActive: z.boolean(),
  createdDate: isoDateSchema,
  createdAt: z.string(),
  archivedAt: z.string().nullable(),
})
export type Task = z.infer<typeof taskSchema>

export const entrySchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  sphereId: z.uuid(),
  taskId: z.uuid().nullable(),
  seasonId: z.uuid(),
  date: isoDateSchema,
  status: entryStatusSchema,
  xpDelta: z.number().int(),
  note: z.string().nullable(),
  createdAt: z.string(),
})
export type Entry = z.infer<typeof entrySchema>

export const seasonSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  name: z.string().min(1),
  startDate: isoDateSchema,
  lengthDays: z.number().int().positive(),
  endedAt: z.string().nullable(),
  createdAt: z.string(),
})
export type Season = z.infer<typeof seasonSchema>

export const userSettingsSchema = z.object({
  userId: z.uuid(),
  timezone: z.string().min(1),
  dayCutoffHour: z.number().int().min(0).max(23),
  lastProcessedDate: isoDateSchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type UserSettings = z.infer<typeof userSettingsSchema>

/**
 * Показатель на обзоре: вес, калории, подписчики. В отличие от сфер, XP за
 * него не начисляется — результат зависит не только от усилия (раздел 7).
 *
 * Цель: targetValue + targetDate — траектория к значению к сроку; только
 * targetValue — дневная норма; ничего — просто наблюдение.
 */
export const metricSourceSchema = z.enum(['whoop', 'health'])
export type MetricSource = z.infer<typeof metricSourceSchema>

export const metricSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  name: z.string().min(1),
  unit: z.string(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  sortOrder: z.number().int(),
  startValue: z.number().nullable(),
  startDate: isoDateSchema.nullable(),
  targetValue: z.number().nullable(),
  targetDate: isoDateSchema.nullable(),
  higherIsBetter: z.boolean(),
  quickEntry: z.boolean(),
  /** Откуда приходят значения: null — вводятся вручную, 'whoop' — с браслета,
   * 'health' — из Apple Health через команду на iPhone. */
  source: metricSourceSchema.nullable(),
  sourceKey: z.string().nullable(),
  createdAt: z.string(),
  archivedAt: z.string().nullable(),
})
export type Metric = z.infer<typeof metricSchema>

/** Одно значение показателя за день. */
export const metricValueSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  metricId: z.uuid(),
  date: isoDateSchema,
  value: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type MetricValue = z.infer<typeof metricValueSchema>

export const bookStatusSchema = z.enum(['planned', 'reading', 'done', 'dropped'])
export type BookStatus = z.infer<typeof bookStatusSchema>

export const bookSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  title: z.string().min(1),
  author: z.string().nullable(),
  totalPages: z.number().int().nullable(),
  currentPage: z.number().int(),
  status: bookStatusSchema,
  startedOn: isoDateSchema.nullable(),
  finishedOn: isoDateSchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type Book = z.infer<typeof bookSchema>

/**
 * Цель: к чему иду. Может опираться на показатель — тогда прогресс берётся из
 * его замеров (вес 80 кг к июню), а не дублируется.
 */
export const goalSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  title: z.string().min(1),
  why: z.string().nullable(),
  metricId: z.uuid().nullable(),
  targetDate: isoDateSchema.nullable(),
  sortOrder: z.number().int(),
  doneOn: isoDateSchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  archivedAt: z.string().nullable(),
})
export type Goal = z.infer<typeof goalSchema>

/** day — задача на конкретный день, week — шаг недели (date — понедельник). */
export const planScopeSchema = z.enum(['day', 'week'])
export type PlanScope = z.infer<typeof planScopeSchema>

export const planItemSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  goalId: z.uuid().nullable(),
  title: z.string().min(1),
  scope: planScopeSchema,
  date: isoDateSchema,
  doneOn: isoDateSchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  archivedAt: z.string().nullable(),
})
export type PlanItem = z.infer<typeof planItemSchema>

/** День программы тренировок: weekday 1 — понедельник … 7 — воскресенье. */
export const workoutDaySchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  weekday: z.number().int().min(1).max(7),
  title: z.string().min(1),
  sortOrder: z.number().int(),
  archivedAt: z.string().nullable(),
})
export type WorkoutDay = z.infer<typeof workoutDaySchema>

export const workoutExerciseSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  dayId: z.uuid(),
  name: z.string().min(1),
  sets: z.number().int().min(1).max(10),
  target: z.string().nullable(),
  note: z.string().nullable(),
  sortOrder: z.number().int(),
  archivedAt: z.string().nullable(),
})
export type WorkoutExercise = z.infer<typeof workoutExerciseSchema>

/** Один подход в конкретный день: сколько сделано и стоит ли галочка. */
export const workoutSetSchema = z.object({
  id: z.uuid(),
  exerciseId: z.uuid(),
  date: isoDateSchema,
  setNo: z.number().int().min(1).max(10),
  value: z.number().nullable(),
  /** Вес снаряда в кг; null — свой вес. */
  weight: z.number().nullable(),
  done: z.boolean(),
})
export type WorkoutSet = z.infer<typeof workoutSetSchema>

/** Разбор недели: неделя задаётся понедельником, одна запись на неделю. */
export const weeklyReviewSchema = z.object({
  id: z.uuid(),
  weekStart: isoDateSchema,
  wentWell: z.string().nullable(),
  gotInWay: z.string().nullable(),
  focus: z.string().nullable(),
  updatedAt: z.string(),
})
export type WeeklyReview = z.infer<typeof weeklyReviewSchema>

/** Кто написал запись дневника: человек или Claude из своих наблюдений. */
export const diaryAuthorSchema = z.enum(['me', 'claude'])
export type DiaryAuthor = z.infer<typeof diaryAuthorSchema>

export type DiaryEntry = {
  id: string
  date: string
  author: DiaryAuthor
  body: string
  createdAt: string
  updatedAt: string
  archivedAt: string | null
}

/**
 * Финансы (раздел 3.10 CLAUDE.md). Только названия мест и суммы: номеров
 * карт, адресов кошельков и ключей здесь нет и быть не должно.
 */
export const financeAccountKindSchema = z.enum([
  'bank',
  'cash',
  'deposit',
  'exchange',
  'wallet',
  // мне должны: прибавляется к итогу, показывается отдельно
  'lent',
  // я должен: вычитается из итога
  'debt',
  'other',
])
export type FinanceAccountKind = z.infer<typeof financeAccountKindSchema>

export type FinanceAccount = {
  id: string
  userId: string
  name: string
  kind: FinanceAccountKind
  sortOrder: number
  createdAt: string
  archivedAt: string | null
}

export type FinanceHolding = {
  id: string
  userId: string
  accountId: string
  /** Тикер в верхнем регистре: KZT, USD, USDT, ETH. */
  asset: string
  label: string | null
  /** Деньги: депозит, не для трат. Крипта: в работе (Earn, стейкинг, P2P). */
  inWork: boolean
  manualPriceUsd: number | null
  /** Годовой процент, если капает; null — нет. */
  apr: number | null
  sortOrder: number
  createdAt: string
  archivedAt: string | null
}

export type FinanceBalance = {
  id: string
  userId: string
  holdingId: string
  date: string
  amount: number
  /** Стоимость в долларах по курсу на момент ввода; null — курса не было. */
  usdValue: number | null
  /** Тенге за доллар на момент ввода. */
  usdKzt: number | null
  createdAt: string
  updatedAt: string
}

export const financeFlowKindSchema = z.enum(['income', 'expense'])
export type FinanceFlowKind = z.infer<typeof financeFlowKindSchema>

export type FinanceFlow = {
  id: string
  userId: string
  date: string
  kind: FinanceFlowKind
  category: string
  amount: number
  currency: string
  usdValue: number | null
  usdKzt: number | null
  createdAt: string
  archivedAt: string | null
}
