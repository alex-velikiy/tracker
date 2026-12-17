import { toGoal, toPlanItem } from '@/lib/db/mappers'
import { fetchAllPages } from '@/lib/db/paginate'
import { createClient } from '@/lib/supabase/server'
import type { Goal, PlanItem } from '@/lib/types/domain'

/** Чтение плана. Фильтр по user_id делает RLS, как и в остальных модулях. */

export async function listGoals(): Promise<Goal[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('goals')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) throw new Error(`Не удалось загрузить цели: ${error.message}`)

  return data.map(toGoal)
}

/**
 * Пункты плана начиная с даты. Невыполненные пункты из прошлого грузятся
 * всегда, сколько бы им ни было: они переезжают на сегодня и не должны
 * потеряться из-за окна по датам.
 */
export async function listPlanItemsFrom(fromDate: string): Promise<PlanItem[]> {
  const supabase = await createClient()
  const rows = await fetchAllPages(
    (from, to) =>
      supabase
        .from('plan_items')
        .select('*')
        .is('archived_at', null)
        .or(`date.gte.${fromDate},done_on.is.null,done_on.gte.${fromDate}`)
        .order('date', { ascending: true })
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to),
    'Не удалось загрузить план',
  )

  return rows.map(toPlanItem)
}

/** Всё, включая архив, — для выгрузки. */
export async function listAllPlanItems(): Promise<PlanItem[]> {
  const supabase = await createClient()
  const rows = await fetchAllPages(
    (from, to) =>
      supabase
        .from('plan_items')
        .select('*')
        .order('date', { ascending: true })
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to),
    'Не удалось загрузить план',
  )

  return rows.map(toPlanItem)
}
