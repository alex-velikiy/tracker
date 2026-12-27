'use server'

import { revalidatePath } from 'next/cache'

import { validationFailed, type FormState } from '@/lib/actions/state'
import { currentDate } from '@/lib/dates/day'
import { getUserSettings } from '@/lib/db/spheres'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import { diaryArchiveSchema, diaryInputSchema, diaryUpdateSchema } from '@/lib/validation/diary'

async function isFuture(date: string): Promise<boolean> {
  const settings = await getUserSettings()
  return date > currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)
}

const FUTURE: FormState = { status: 'error', message: 'Этот день ещё не наступил' }

/** Новая запись. С сайта пишет человек, поэтому без author — его слова. */
export async function createDiaryEntry(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = diaryInputSchema.safeParse({
    date: formData.get('date'),
    author: formData.get('author') ?? 'me',
    body: formData.get('body'),
  })
  if (!parsed.success) return validationFailed(parsed.error)
  if (await isFuture(parsed.data.date)) return FUTURE

  const user = await requireUser()
  const supabase = await createClient()
  const { error } = await supabase.from('diary_entries').insert({ user_id: user.id, ...parsed.data })
  if (error) return { status: 'error', message: `Не сохранилось: ${error.message}` }

  revalidatePath('/diary')
  return { status: 'success' }
}

/** Правка текста и даты. Автор остаётся: его не даёт поменять и база. */
export async function updateDiaryEntry(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = diaryUpdateSchema.safeParse({
    id: formData.get('id'),
    date: formData.get('date'),
    body: formData.get('body'),
  })
  if (!parsed.success) return validationFailed(parsed.error)
  if (await isFuture(parsed.data.date)) return FUTURE

  await requireUser()
  const supabase = await createClient()
  const { error } = await supabase
    .from('diary_entries')
    .update({ date: parsed.data.date, body: parsed.data.body })
    .eq('id', parsed.data.id)
  if (error) return { status: 'error', message: `Не сохранилось: ${error.message}` }

  revalidatePath('/diary')
  return { status: 'success' }
}

export async function setDiaryArchived(formData: FormData): Promise<void> {
  const parsed = diaryArchiveSchema.safeParse({ id: formData.get('id'), archived: formData.get('archived') })
  if (!parsed.success) return

  await requireUser()
  const supabase = await createClient()
  await supabase
    .from('diary_entries')
    .update({ archived_at: parsed.data.archived === 'true' ? new Date().toISOString() : null })
    .eq('id', parsed.data.id)
  revalidatePath('/diary')
}
