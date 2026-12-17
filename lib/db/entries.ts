import { toEntry, toSeason } from '@/lib/db/mappers'
import { fetchAllPages } from '@/lib/db/paginate'
import { createClient } from '@/lib/supabase/server'
import type { Entry, Season } from '@/lib/types/domain'

export async function getActiveSeason(): Promise<Season | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('seasons')
    .select('*')
    .is('ended_at', null)
    .maybeSingle()

  if (error) throw new Error(`Не удалось загрузить сезон: ${error.message}`)

  return data ? toSeason(data) : null
}

/**
 * Записи начиная с даты — для закрытия дня.
 *
 * Берём не весь сезон: закрытию нужен только необработанный хвост плюс начало
 * его первой недели, чтобы правильно посчитать израсходованные rest-дни.
 * Фильтр по сезону здесь не нужен — важна дата, а не принадлежность сезону.
 */
export async function listEntriesFrom(fromDate: string): Promise<Entry[]> {
  const supabase = await createClient()
  const rows = await fetchAllPages(
    (from, to) =>
      supabase
        .from('entries')
        .select('*')
        .gte('date', fromDate)
        .order('date', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to),
    'Не удалось загрузить журнал',
  )

  return rows.map(toEntry)
}
