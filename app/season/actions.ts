'use server'

import { revalidatePath } from 'next/cache'

import { validationFailed, type FormState } from '@/lib/actions/state'
import { currentDate } from '@/lib/dates/day'
import { getUserSettings } from '@/lib/db/spheres'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import { seasonInputSchema, seasonUpdateSchema } from '@/lib/validation/seasons'

function refresh() {
  revalidatePath('/season')
  revalidatePath('/history')
  revalidatePath('/')
}

function readForm(formData: FormData) {
  return {
    name: formData.get('name'),
    lengthDays: formData.get('lengthDays'),
  }
}

/**
 * Завершает текущий сезон и открывает следующий.
 *
 * Дата старта считается на сервере, а не приходит из формы: сезон должен
 * начинаться с того дня, который пользователь считает сегодняшним, с учётом
 * часа смены дня.
 *
 * Действие необратимое — журнал остаётся, но счётчики обнуляются, потому что
 * XP суммируется по активному сезону.
 */
export async function endSeason(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = seasonInputSchema.safeParse(readForm(formData))
  if (!parsed.success) return validationFailed(parsed.error)

  await requireUser()
  const settings = await getUserSettings()

  const startDate = currentDate(
    new Date(),
    settings?.timezone ?? 'UTC',
    settings?.dayCutoffHour ?? 4,
  )

  const supabase = await createClient()
  const { error } = await supabase.rpc('end_season', {
    p_name: parsed.data.name,
    p_length_days: parsed.data.lengthDays,
    p_start_date: startDate,
  })

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}

/** Правка текущего сезона. Записи журнала при этом не пересчитываются. */
export async function updateSeason(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = seasonUpdateSchema.safeParse({
    ...readForm(formData),
    id: formData.get('id'),
  })
  if (!parsed.success) return validationFailed(parsed.error)

  await requireUser()
  const supabase = await createClient()

  const { error } = await supabase
    .from('seasons')
    .update({ name: parsed.data.name, length_days: parsed.data.lengthDays })
    .eq('id', parsed.data.id)

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}
