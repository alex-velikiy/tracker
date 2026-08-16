import { toEntry, toSeason } from '@/lib/db/mappers'
import { createClient } from '@/lib/supabase/server'
import type { Entry, Season } from '@/lib/types/domain'

/** Все сезоны, свежие сверху. Активный — тот, у которого ended_at пуст. */
export async function listSeasons(): Promise<Season[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('seasons')
    .select('*')
    .order('start_date', { ascending: false })

  if (error) throw new Error(`Не удалось загрузить сезоны: ${error.message}`)

  return data.map(toSeason)
}

/**
 * Записи по списку сезонов — для экрана итогов.
 *
 * Одним запросом на все сезоны, а не по одному на каждый: сезонов немного, а
 * итоги показываются сразу для всех.
 */
export async function listEntriesBySeasons(seasonIds: string[]): Promise<Entry[]> {
  if (seasonIds.length === 0) return []

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('entries')
    .select('*')
    .in('season_id', seasonIds)

  if (error) throw new Error(`Не удалось загрузить журнал: ${error.message}`)

  return data.map(toEntry)
}
