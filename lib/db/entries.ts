import { toEntry, toSeason } from '@/lib/db/mappers'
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
 * Записи журнала за сезон.
 *
 * Тянем их целиком и считаем XP в приложении, а не агрегатом в SQL: то же
 * множество нужно и для состояния чек-листа, и позже для серий. Сезон — это
 * порядок сотен строк, лишний запрос дороже.
 */
export async function listSeasonEntries(seasonId: string): Promise<Entry[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('entries')
    .select('*')
    .eq('season_id', seasonId)
    .order('created_at', { ascending: true })

  if (error) throw new Error(`Не удалось загрузить журнал: ${error.message}`)

  return data.map(toEntry)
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
  const { data, error } = await supabase
    .from('entries')
    .select('*')
    .gte('date', fromDate)

  if (error) throw new Error(`Не удалось загрузить журнал: ${error.message}`)

  return data.map(toEntry)
}
