'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { validationFailed, type FormState } from '@/lib/actions/state'
import { currentDate } from '@/lib/dates/day'
import { getActiveSeason, listEntriesFrom } from '@/lib/db/entries'
import { getUserSettings } from '@/lib/db/spheres'
import { EVENT_UNDO_NOTE, lastActiveEvent } from '@/lib/scoring/events'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'

const markDailySchema = z.object({
  taskId: z.uuid(),
  status: z.enum(['full', 'min']),
})

const taskRefSchema = z.object({
  taskId: z.uuid(),
})

/**
 * Дата считается на сервере из настроек пользователя и никогда не берётся из
 * формы: иначе отметку можно было бы поставить задним числом, обойдя закрытие
 * дня.
 */
async function today(): Promise<string> {
  const settings = await getUserSettings()
  return currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)
}

export async function markDaily(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = markDailySchema.safeParse({
    taskId: formData.get('taskId'),
    status: formData.get('status'),
  })
  if (!parsed.success) return validationFailed(parsed.error)

  await requireUser()
  const supabase = await createClient()

  // Компенсация и новая отметка пишутся одной транзакцией внутри функции,
  // под блокировкой строки задачи.
  const { error } = await supabase.rpc('mark_daily', {
    p_task_id: parsed.data.taskId,
    p_date: await today(),
    p_status: parsed.data.status,
  })

  if (error) return { status: 'error', message: error.message }

  revalidatePath('/')
  return { status: 'success' }
}

/**
 * Снятие отметки. Одна запись со статусом 'cleared' одновременно обнуляет
 * начисленное за день и возвращает день в неотмеченное состояние.
 */
export async function clearDaily(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = taskRefSchema.safeParse({ taskId: formData.get('taskId') })
  if (!parsed.success) return validationFailed(parsed.error)

  await requireUser()
  const supabase = await createClient()

  const { error } = await supabase.rpc('clear_daily', {
    p_task_id: parsed.data.taskId,
    p_date: await today(),
  })

  if (error) return { status: 'error', message: error.message }

  revalidatePath('/')
  return { status: 'success' }
}

export async function markAdhoc(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = taskRefSchema.safeParse({ taskId: formData.get('taskId') })
  if (!parsed.success) return validationFailed(parsed.error)

  await requireUser()
  const supabase = await createClient()

  const { error } = await supabase.rpc('mark_adhoc', {
    p_task_id: parsed.data.taskId,
    p_date: await today(),
  })

  if (error) return { status: 'error', message: error.message }

  revalidatePath('/')
  return { status: 'success' }
}

/**
 * Отмена последней сегодняшней записи разового события. Журнал только
 * дописывается (CLAUDE.md, 3.3), поэтому откат — запись с обратным знаком.
 */
export async function undoAdhoc(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = taskRefSchema.safeParse({ taskId: formData.get('taskId') })
  if (!parsed.success) return validationFailed(parsed.error)

  const user = await requireUser()
  const date = await today()
  const [entries, season] = await Promise.all([listEntriesFrom(date), getActiveSeason()])
  const entry = lastActiveEvent(entries, parsed.data.taskId, date)
  if (!entry) return { status: 'error', message: 'Сегодня это не записано, отменять нечего' }
  if (!season) return { status: 'error', message: 'Нет активного сезона' }

  const supabase = await createClient()
  const { error } = await supabase.from('entries').insert({
    user_id: user.id,
    sphere_id: entry.sphereId,
    task_id: parsed.data.taskId,
    season_id: entry.seasonId,
    date,
    status: 'adjustment',
    xp_delta: -entry.xpDelta,
    note: EVENT_UNDO_NOTE,
  })
  if (error) return { status: 'error', message: error.message }

  revalidatePath('/')
  return { status: 'success' }
}
