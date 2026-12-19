import { toWeeklyReview } from '@/lib/db/mappers'
import { createClient } from '@/lib/supabase/server'
import type { WeeklyReview } from '@/lib/types/domain'

/** Разборы недель, новые сверху. Фильтр по user_id делает RLS. */
export async function listWeeklyReviews(limit = 8): Promise<WeeklyReview[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('weekly_reviews')
    .select('*')
    .order('week_start', { ascending: false })
    .limit(limit)

  if (error) throw new Error(`Не удалось загрузить разборы недель: ${error.message}`)

  return data.map(toWeeklyReview)
}
