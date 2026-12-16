'use server'

import { revalidatePath } from 'next/cache'

import { validationFailed, type FormState } from '@/lib/actions/state'
import { addDaysToDate, currentDate, type IsoDate } from '@/lib/dates/day'
import { listGoals } from '@/lib/db/plan'
import { getUserSettings } from '@/lib/db/spheres'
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
