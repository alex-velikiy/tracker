'use server'

import { revalidatePath } from 'next/cache'

import { validationFailed, type FormState } from '@/lib/actions/state'
import { addDaysToDate, currentDate, type IsoDate } from '@/lib/dates/day'
import { getUserSettings } from '@/lib/db/spheres'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import { parseProgram } from '@/lib/training/program'
import type { Json } from '@/lib/supabase/database.types'
import { programTextSchema, SET_EDIT_DAYS, setInputSchema } from '@/lib/validation/training'

function refresh() {
  revalidatePath('/')
  revalidatePath('/sport')
}

async function userToday(): Promise<IsoDate> {
  const settings = await getUserSettings()
  return currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)
}

/**
 * Сохранить программу целиком из текста. Старая уходит в архив одной
 * функцией в базе, журнал подходов остаётся.
 */
export async function saveProgram(_prev: FormState, formData: FormData): Promise<FormState> {
  const text = programTextSchema.safeParse(formData.get('program') ?? '')
  if (!text.success) return validationFailed(text.error)

  const parsed = parseProgram(text.data)
  if (!parsed.ok) return { status: 'error', message: parsed.errors.slice(0, 5).join('\n') }

  await requireUser()
  const supabase = await createClient()
  const { error } = await supabase.rpc('replace_workout_program', {
    p_days: parsed.days as unknown as Json,
  })

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}

/** Подход: сколько сделал и галочка. Повторное сохранение перезаписывает. */
export async function saveSet(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = setInputSchema.safeParse({
    exerciseId: formData.get('exerciseId'),
    date: formData.get('date'),
    setNo: formData.get('setNo'),
    value: formData.get('value') ?? '',
    // Старая версия страницы поля веса не присылает — тогда вес не трогаем.
    weight: formData.has('weight') ? formData.get('weight') : '',
    done: formData.get('done'),
  })
  if (!parsed.success) return validationFailed(parsed.error)

  const today = await userToday()
  if (parsed.data.date > today || parsed.data.date < addDaysToDate(today, -SET_EDIT_DAYS)) {
    return { status: 'error', message: 'Подходы записываются за последнюю неделю' }
  }

  const user = await requireUser()
  const supabase = await createClient()
  const { error } = await supabase.from('workout_sets').upsert(
    {
      user_id: user.id,
      exercise_id: parsed.data.exerciseId,
      date: parsed.data.date,
      set_no: parsed.data.setNo,
      value: parsed.data.value,
      ...(formData.has('weight') ? { weight: parsed.data.weight } : {}),
      done: parsed.data.done,
    },
    { onConflict: 'exercise_id,date,set_no' },
  )

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}
