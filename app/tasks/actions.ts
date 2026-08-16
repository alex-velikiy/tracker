'use server'

import { revalidatePath } from 'next/cache'

import { validationFailed, type FormState } from '@/lib/actions/state'
import { currentDate } from '@/lib/dates/day'
import { getUserSettings } from '@/lib/db/spheres'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import { taskIdSchema, taskInputSchema, type TaskInput } from '@/lib/validation/tasks'

function refresh() {
  revalidatePath('/tasks')
  revalidatePath('/spheres')
  revalidatePath('/')
}

function readTaskForm(formData: FormData) {
  return {
    sphereId: formData.get('sphereId'),
    title: formData.get('title'),
    notes: formData.get('notes'),
    kind: formData.get('kind'),
    xpFull: formData.get('xpFull'),
    xpMin: formData.get('xpMin'),
    xpMiss: formData.get('xpMiss'),
    xpValue: formData.get('xpValue'),
    dailyCap: formData.get('dailyCap'),
    restDaysPerWeek: formData.get('restDaysPerWeek'),
  }
}

/**
 * Раскладка полей по колонкам. Набор осмысленных полей зависит от kind, и в БД
 * это закреплено CHECK-ограничениями: лишнее поле не просто игнорируется, а
 * отклоняется. Поэтому обнуляем явно, а не полагаемся на undefined.
 */
function toRow(input: TaskInput) {
  const common = {
    sphere_id: input.sphereId,
    title: input.title,
    notes: input.notes ?? null,
    kind: input.kind,
  }

  if (input.kind === 'daily') {
    return {
      ...common,
      xp_full: input.xpFull,
      xp_min: input.xpMin ?? null,
      xp_miss: input.xpMiss,
      xp_value: null,
      daily_cap: null,
      rest_days_per_week: input.restDaysPerWeek,
    }
  }

  return {
    ...common,
    xp_full: null,
    xp_min: null,
    xp_miss: null,
    xp_value: input.xpValue,
    daily_cap: input.dailyCap ?? null,
    rest_days_per_week: 0,
  }
}

export async function createTask(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = taskInputSchema.safeParse(readTaskForm(formData))
  if (!parsed.success) return validationFailed(parsed.error)

  const user = await requireUser()
  const settings = await getUserSettings()

  // created_date считается в таймзоне пользователя с учётом часа смены дня:
  // задача, заведённая в час ночи, не должна требовать отметки за «вчера».
  const createdDate = currentDate(
    new Date(),
    settings?.timezone ?? 'UTC',
    settings?.dayCutoffHour ?? 4,
  )

  const supabase = await createClient()
  const { error } = await supabase.from('tasks').insert({
    ...toRow(parsed.data),
    user_id: user.id,
    created_date: createdDate,
  })

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}

/**
 * Изменение весов — операция на 30 секунд, доступная прямо из карточки.
 * Числа XP это гипотеза, а не константа, и первые две недели они будут
 * выставлены неверно.
 *
 * created_date не трогаем: задача не должна задним числом начать влиять на
 * другие дни. Прошлые записи журнала тоже не пересчитываются — там xp_delta
 * зафиксирован в момент события.
 */
export async function updateTask(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = taskIdSchema.safeParse({ id: formData.get('id') })
  if (!id.success) return { status: 'error', message: 'Событие не найдено' }

  const parsed = taskInputSchema.safeParse(readTaskForm(formData))
  if (!parsed.success) return validationFailed(parsed.error)

  const supabase = await createClient()
  const { error } = await supabase
    .from('tasks')
    .update(toRow(parsed.data))
    .eq('id', id.data.id)

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}

export async function archiveTask(formData: FormData): Promise<void> {
  const parsed = taskIdSchema.safeParse({ id: formData.get('id') })
  if (!parsed.success) return

  const supabase = await createClient()
  await supabase
    .from('tasks')
    .update({ archived_at: new Date().toISOString(), is_active: false })
    .eq('id', parsed.data.id)

  refresh()
}

export async function restoreTask(formData: FormData): Promise<void> {
  const parsed = taskIdSchema.safeParse({ id: formData.get('id') })
  if (!parsed.success) return

  const supabase = await createClient()
  await supabase
    .from('tasks')
    .update({ archived_at: null, is_active: true })
    .eq('id', parsed.data.id)

  refresh()
}
