import { toSphere, toUserSettings } from '@/lib/db/mappers'
import { createClient } from '@/lib/supabase/server'
import type { Sphere, UserSettings } from '@/lib/types/domain'

/**
 * Чтение сфер и настроек. Фильтрации по user_id здесь нет намеренно — её
 * делает RLS. Дублировать условие в запросе значит завести второй источник
 * правды о том, чьи это данные.
 */

export async function listSpheres(): Promise<Sphere[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('spheres')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) throw new Error(`Не удалось загрузить сферы: ${error.message}`)

  return data.map(toSphere)
}

export async function getUserSettings(): Promise<UserSettings | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('user_settings').select('*').maybeSingle()

  if (error) throw new Error(`Не удалось загрузить настройки: ${error.message}`)

  return data ? toUserSettings(data) : null
}

/** Сферы делятся на активные и архив — экраны показывают их отдельно. */
export function splitByArchived(spheres: Sphere[]): {
  active: Sphere[]
  archived: Sphere[]
} {
  return {
    active: spheres.filter((sphere) => sphere.archivedAt === null),
    archived: spheres.filter((sphere) => sphere.archivedAt !== null),
  }
}
