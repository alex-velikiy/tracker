'use server'

import { revalidatePath } from 'next/cache'

import { validationFailed, type FormState } from '@/lib/actions/state'
import { addDaysToDate, currentDate, startOfIsoWeek, type IsoDate } from '@/lib/dates/day'
import { listPlanItemsFrom } from '@/lib/db/plan'
import { getUserSettings } from '@/lib/db/spheres'
import { parseSteps, reviewWeekStart } from '@/lib/review/summary'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import { MAX_REVIEW_STEPS, MAX_STEP_LENGTH, reviewInputSchema } from '@/lib/validation/review'

async function userToday(): Promise<IsoDate> {
  const settings = await getUserSettings()
  return currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)
}

/**
 * Сохраняет разбор недели и сразу записывает шаги на следующую неделю в план.
 * Повторное сохранение перезаписывает ответы, а уже записанные шаги не
 * задваивает.
 */
export async function saveReview(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = reviewInputSchema.safeParse({
    weekStart: formData.get('weekStart'),
    wentWell: formData.get('wentWell') ?? '',
    gotInWay: formData.get('gotInWay') ?? '',
    focus: formData.get('focus') ?? '',
    steps: formData.get('steps') ?? '',
  })
  if (!parsed.success) return validationFailed(parsed.error)

  const today = await userToday()
  const allowed = new Set([reviewWeekStart(today), startOfIsoWeek(today)])
  if (!allowed.has(parsed.data.weekStart)) {
    return { status: 'error', message: 'Эту неделю уже не разобрать — обнови страницу' }
  }

  const steps = parseSteps(parsed.data.steps)
  if (steps.length > MAX_REVIEW_STEPS) {
    return { status: 'error', message: `Шагов не больше ${MAX_REVIEW_STEPS} за раз` }
  }
  const tooLong = steps.find((step) => step.length > MAX_STEP_LENGTH)
  if (tooLong) {
    return { status: 'error', message: `Шаг длиннее ${MAX_STEP_LENGTH} символов: «${tooLong.slice(0, 40)}…»` }
  }

  const user = await requireUser()
  const supabase = await createClient()

  const { error } = await supabase.from('weekly_reviews').upsert(
    {
      user_id: user.id,
      week_start: parsed.data.weekStart,
      went_well: parsed.data.wentWell,
      got_in_way: parsed.data.gotInWay,
      focus: parsed.data.focus,
    },
    { onConflict: 'user_id,week_start' },
  )
  if (error) return { status: 'error', message: `Разбор не сохранился: ${error.message}` }

  const nextWeek = addDaysToDate(parsed.data.weekStart, 7)
  let added = 0
  if (steps.length > 0) {
    const existing = await listPlanItemsFrom(nextWeek)
    const key = (title: string) => title.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim()
    const taken = new Set(
      existing
        .filter((item) => item.scope === 'week' && item.date === nextWeek)
        .map((item) => key(item.title)),
    )
    const fresh = steps.filter((step) => !taken.has(key(step)))

    if (fresh.length > 0) {
      const { error: insertError } = await supabase.from('plan_items').insert(
        fresh.map((title) => ({
          user_id: user.id,
          title,
          scope: 'week' as const,
          date: nextWeek,
        })),
      )
      if (insertError) {
        revalidatePath('/review')
        return {
          status: 'error',
          message: `Ответы сохранены, а шаги нет: ${insertError.message}. Нажми «Сохранить» ещё раз.`,
        }
      }
    }
    added = fresh.length
  }

  revalidatePath('/')
  revalidatePath('/plan')
  revalidatePath('/review')
  return {
    status: 'success',
    message:
      added > 0
        ? `Разбор сохранён, в план на следующую неделю добавлено шагов: ${added}.`
        : 'Разбор сохранён.',
  }
}
