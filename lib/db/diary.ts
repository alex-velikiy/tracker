import { toDiaryEntry } from '@/lib/db/mappers'
import { fetchAllPages } from '@/lib/db/paginate'
import { createClient } from '@/lib/supabase/server'
import type { DiaryEntry } from '@/lib/types/domain'

/** Дневник за период или целиком, вместе с архивом. Фильтр по user_id делает RLS. */
export async function listDiary(period: { from?: string; to?: string } = {}): Promise<DiaryEntry[]> {
  const supabase = await createClient()
  const rows = await fetchAllPages(
    (from, to) =>
      supabase
        .from('diary_entries')
        .select('*')
        .gte('date', period.from ?? '0001-01-01')
        .lte('date', period.to ?? '9999-12-31')
        .order('date', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id', { ascending: true })
        .range(from, to),
    'Не удалось загрузить дневник',
  )

  return rows.map(toDiaryEntry)
}
