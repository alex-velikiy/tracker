'use server'

import { revalidatePath } from 'next/cache'

import { validationFailed, type FormState } from '@/lib/actions/state'
import { addDaysToDate, currentDate, type IsoDate } from '@/lib/dates/day'
import { listMetrics } from '@/lib/db/metrics'
import { listGoals, listPlanItemsFrom } from '@/lib/db/plan'
import { getUserSettings } from '@/lib/db/spheres'
import { parsePlanText, sameTitleKey, type ImportedItem } from '@/lib/plan/import'
import { postponedDate, weekStartFor } from '@/lib/plan/view'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import {
  goalInputSchema,
  goalUpdateSchema,
  idSchema,
  planItemInputSchema,
} from '@/lib/validation/plan'

/** План виден на главном экране и на своей странице. */
function refresh() {
  revalidatePath('/')
  revalidatePath('/plan')
}

/** «Сегодня» в таймзоне пользователя, с тем же часом смены дня, что у трекера. */
async function userToday(): Promise<IsoDate> {
  const settings = await getUserSettings()
  return currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)
}

// --- Цели ---------------------------------------------------------------------

function readGoalForm(formData: FormData) {
  return {
    title: formData.get('title'),
    why: formData.get('why'),
    metricId: formData.get('metricId'),
    targetDate: formData.get('targetDate'),
  }
}

export async function createGoal(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = goalInputSchema.safeParse(readGoalForm(formData))
  if (!parsed.success) return validationFailed(parsed.error)

  const user = await requireUser()
  const goals = await listGoals()
  const nextOrder = goals.reduce((max, goal) => Math.max(max, goal.sortOrder), -1) + 1

  const supabase = await createClient()
  const { error } = await supabase.from('goals').insert({
    user_id: user.id,
    title: parsed.data.title,
    why: parsed.data.why ?? null,
    metric_id: parsed.data.metricId ?? null,
    target_date: parsed.data.targetDate ?? null,
    sort_order: nextOrder,
  })

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}

export async function updateGoal(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = goalUpdateSchema.safeParse({ ...readGoalForm(formData), id: formData.get('id') })
  if (!parsed.success) return validationFailed(parsed.error)

  await requireUser()
  const supabase = await createClient()
  const { error } = await supabase
    .from('goals')
    .update({
      title: parsed.data.title,
      why: parsed.data.why ?? null,
      metric_id: parsed.data.metricId ?? null,
      target_date: parsed.data.targetDate ?? null,
    })
    .eq('id', parsed.data.id)

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}

/** Цель достигнута — или отметку сняли, если нажали по ошибке. */
export async function toggleGoalDone(formData: FormData): Promise<void> {
  const parsed = idSchema.safeParse({ id: formData.get('id') })
  if (!parsed.success) return

  await requireUser()
  const goal = (await listGoals()).find((entry) => entry.id === parsed.data.id)
  if (!goal) return

  const supabase = await createClient()
  await supabase
    .from('goals')
    .update({ done_on: goal.doneOn === null ? await userToday() : null })
    .eq('id', goal.id)

  refresh()
}

/** Удаления нет: цель уходит в архив, её шаги остаются в истории. */
export async function archiveGoal(formData: FormData): Promise<void> {
  const parsed = idSchema.safeParse({ id: formData.get('id') })
  if (!parsed.success) return

  await requireUser()
  const supabase = await createClient()
  await supabase
    .from('goals')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', parsed.data.id)

  refresh()
}

// --- Пункты плана ---------------------------------------------------------------

export async function createPlanItem(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = planItemInputSchema.safeParse({
    title: formData.get('title'),
    scope: formData.get('scope'),
    date: formData.get('date'),
    goalId: formData.get('goalId'),
  })
  if (!parsed.success) return validationFailed(parsed.error)

  const today = await userToday()
  const date = parsed.data.scope === 'week' ? weekStartFor(parsed.data.date) : parsed.data.date
  const earliest = parsed.data.scope === 'week' ? weekStartFor(today) : today

  if (date < earliest) {
    return { status: 'error', message: 'На прошедшие дни план не составляют' }
  }
  if (date > addDaysToDate(today, 366)) {
    return { status: 'error', message: 'Не дальше чем на год вперёд' }
  }

  const user = await requireUser()
  const supabase = await createClient()
  const { error } = await supabase.from('plan_items').insert({
    user_id: user.id,
    goal_id: parsed.data.goalId ?? null,
    title: parsed.data.title,
    scope: parsed.data.scope,
    date,
  })

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}

/**
 * Только отметить сделанным, без переключения. Нужен таймеру «Старт»: он
 * срабатывает сам, и если задачу уже отметили на другом устройстве,
 * переключатель снял бы отметку.
 */
export async function markPlanItemDone(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = idSchema.safeParse({ id: formData.get('id') })
  if (!parsed.success) return validationFailed(parsed.error)

  await requireUser()
  const supabase = await createClient()
  const { error } = await supabase
    .from('plan_items')
    .update({ done_on: await userToday() })
    .eq('id', parsed.data.id)
    .is('done_on', null)

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}

async function findItem(id: string) {
  const supabase = await createClient()
  const { data } = await supabase.from('plan_items').select('*').eq('id', id).maybeSingle()
  return data
}

/** Сделал / не сделал. Дата отметки — «сегодня» пользователя. */
export async function togglePlanItem(formData: FormData): Promise<void> {
  const parsed = idSchema.safeParse({ id: formData.get('id') })
  if (!parsed.success) return

  await requireUser()
  const item = await findItem(parsed.data.id)
  if (!item) return

  const supabase = await createClient()
  await supabase
    .from('plan_items')
    .update({ done_on: item.done_on === null ? await userToday() : null })
    .eq('id', item.id)

  refresh()
}

/** Позже: задача — на завтра, шаг — на следующую неделю. */
export async function postponePlanItem(formData: FormData): Promise<void> {
  const parsed = idSchema.safeParse({ id: formData.get('id') })
  if (!parsed.success) return

  await requireUser()
  const item = await findItem(parsed.data.id)
  if (!item || item.done_on !== null) return

  const scope = item.scope === 'week' ? 'week' : 'day'
  const supabase = await createClient()
  await supabase
    .from('plan_items')
    .update({ date: postponedDate(scope, await userToday()) })
    .eq('id', item.id)

  refresh()
}

/** Убрать из плана. Удаления нет — пункт уходит в архив. */
export async function archivePlanItem(formData: FormData): Promise<void> {
  const parsed = idSchema.safeParse({ id: formData.get('id') })
  if (!parsed.success) return

  await requireUser()
  const supabase = await createClient()
  await supabase
    .from('plan_items')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', parsed.data.id)

  refresh()
}

// --- План текстом ----------------------------------------------------------------

/**
 * Вставка целей и шагов одним текстом. Повторная вставка того же текста ничего
 * не дублирует: цель с тем же названием переиспользуется, а пункт с тем же
 * названием на ту же дату пропускается.
 */
export async function importPlan(_prev: FormState, formData: FormData): Promise<FormState> {
  const text = formData.get('plan')
  if (typeof text !== 'string' || text.trim() === '') {
    return { status: 'error', message: 'Вставь текст плана' }
  }
  if (text.length > 8000) {
    return { status: 'error', message: 'Текст длиннее 8000 символов, раздели на части' }
  }

  const today = await userToday()
  const parsed = parsePlanText(text, today)
  if (!parsed.ok) return { status: 'error', message: parsed.errors.join('\n') }

  const user = await requireUser()
  const [goals, metrics, existingItems] = await Promise.all([
    listGoals(),
    listMetrics(),
    listPlanItemsFrom(weekStartFor(today)),
  ])

  const activeMetrics = metrics.filter((metric) => metric.archivedAt === null)
  const metricByName = new Map(activeMetrics.map((metric) => [sameTitleKey(metric.name), metric.id]))
  const unknownMetrics = parsed.goals
    .map((goal) => goal.metricName)
    .filter((name): name is string => name !== null && !metricByName.has(sameTitleKey(name)))
  if (unknownMetrics.length > 0) {
    const known = activeMetrics.map((metric) => metric.name).join(', ') || 'нет ни одного'
    return {
      status: 'error',
      message: `Нет показателя «${unknownMetrics[0]}». Есть: ${known}. Добавь его в «Обзор → Показатели» или убери строку.`,
    }
  }

  // Достигнутые цели не переиспользуем: новые шаги к ним не цепляются.
  const liveGoals = goals.filter((goal) => goal.archivedAt === null && goal.doneOn === null)
  const goalByTitle = new Map(liveGoals.map((goal) => [sameTitleKey(goal.title), goal.id]))
  const supabase = await createClient()

  // 1. Новые цели — одной вставкой.
  const newGoals = parsed.goals.filter((goal) => !goalByTitle.has(sameTitleKey(goal.title)))
  const uniqueNewGoals = [...new Map(newGoals.map((goal) => [sameTitleKey(goal.title), goal])).values()]
  if (liveGoals.length + uniqueNewGoals.length > 30) {
    return { status: 'error', message: 'Активных целей будет больше 30 — сначала закрой старые' }
  }

  if (uniqueNewGoals.length > 0) {
    const nextOrder = goals.reduce((max, goal) => Math.max(max, goal.sortOrder), -1) + 1
    const { data, error } = await supabase
      .from('goals')
      .insert(
        uniqueNewGoals.map((goal, index) => ({
          user_id: user.id,
          title: goal.title,
          why: goal.why,
          target_date: goal.targetDate,
          metric_id: goal.metricName ? (metricByName.get(sameTitleKey(goal.metricName)) ?? null) : null,
          sort_order: nextOrder + index,
        })),
      )
      .select('id, title')

    if (error) return { status: 'error', message: `Цели не сохранились: ${error.message}` }
    for (const row of data) goalByTitle.set(sameTitleKey(row.title), row.id)
  }

  // 2. Пункты — тоже одной вставкой, без повторов.
  const itemKey = (title: string, scope: string, date: string) => `${sameTitleKey(title)}|${scope}|${date}`
  // Невыполненные пункты из прошлого на экране переезжают на сегодня или эту
  // неделю — сравниваем по той дате, где их видно, иначе вставка завтра задвоит.
  const thisWeek = weekStartFor(today)
  const shownDate = (item: (typeof existingItems)[number]) => {
    if (item.doneOn !== null) return item.date
    const anchor = item.scope === 'week' ? thisWeek : today
    return item.date < anchor ? anchor : item.date
  }
  const seen = new Set(
    existingItems
      .filter((item) => item.archivedAt === null)
      .map((item) => itemKey(item.title, item.scope, shownDate(item))),
  )

  const rows: Array<ImportedItem & { goalId: string | null }> = []
  const queue: Array<[string | null, ImportedItem[]]> = [
    ...parsed.goals.map((goal) => [goalByTitle.get(sameTitleKey(goal.title)) ?? null, goal.items] as [string | null, ImportedItem[]]),
    [null, parsed.looseItems],
  ]
  let skipped = 0
  for (const [goalId, items] of queue) {
    for (const item of items) {
      const key = itemKey(item.title, item.scope, item.date)
      if (seen.has(key)) {
        skipped += 1
        continue
      }
      seen.add(key)
      rows.push({ ...item, goalId })
    }
  }

  if (rows.length > 0) {
    const { error } = await supabase.from('plan_items').insert(
      rows.map((row) => ({
        user_id: user.id,
        goal_id: row.goalId,
        title: row.title,
        scope: row.scope,
        date: row.date,
      })),
    )
    if (error) {
      refresh()
      return {
        status: 'error',
        message: `Цели добавлены, а пункты нет: ${error.message}. Вставь текст ещё раз — цели не задвоятся.`,
      }
    }
  }

  refresh()
  const parts = [`целей: ${uniqueNewGoals.length}`, `пунктов: ${rows.length}`]
  if (skipped > 0) parts.push(`повторов пропущено: ${skipped}`)
  return { status: 'success', message: `Добавлено ${parts.join(', ')}.` }
}
