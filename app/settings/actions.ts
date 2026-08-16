'use server'

import { revalidatePath } from 'next/cache'

import { validationFailed, type FormState } from '@/lib/actions/state'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import { settingsInputSchema } from '@/lib/validation/settings'

/**
 * Смена таймзоны и часа смены дня.
 *
 * Прошлое не пересчитывается: записи журнала хранят дату, посчитанную по
 * настройкам на момент события, и переезд в другую страну не должен
 * задним числом перекраивать историю (CLAUDE.md, раздел 7).
 *
 * last_processed_date тоже не трогаем — закрытие дня само не даст откатить
 * счётчик назад.
 */
export async function updateSettings(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = settingsInputSchema.safeParse({
    timezone: formData.get('timezone'),
    dayCutoffHour: formData.get('dayCutoffHour'),
  })
  if (!parsed.success) return validationFailed(parsed.error)

  const user = await requireUser()
  const supabase = await createClient()

  const { error } = await supabase
    .from('user_settings')
    .update({
      timezone: parsed.data.timezone,
      day_cutoff_hour: parsed.data.dayCutoffHour,
    })
    .eq('user_id', user.id)

  if (error) return { status: 'error', message: error.message }

  revalidatePath('/settings')
  revalidatePath('/')
  return { status: 'success' }
}
