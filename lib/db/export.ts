import { toEntry } from '@/lib/db/mappers'
import { listSeasons } from '@/lib/db/seasons'
import { getUserSettings, listSpheres } from '@/lib/db/spheres'
import { listTasks } from '@/lib/db/tasks'
import { createClient } from '@/lib/supabase/server'
import type { Entry, Season, Sphere, Task, UserSettings } from '@/lib/types/domain'

/**
 * Весь журнал целиком, без окон по датам: выгрузка обязана быть полной, иначе
 * это не выгрузка. RLS ограничивает выборку своими строками.
 */
async function listAllEntries(): Promise<Entry[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('entries')
    .select('*')
    .order('created_at', { ascending: true })

  if (error) throw new Error(`Не удалось загрузить журнал: ${error.message}`)

  return data.map(toEntry)
}

export type ExportData = {
  settings: UserSettings | null
  seasons: Season[]
  spheres: Sphere[]
  tasks: Task[]
  entries: Entry[]
}

export async function loadExportData(): Promise<ExportData> {
  const [settings, seasons, spheres, tasks, entries] = await Promise.all([
    getUserSettings(),
    listSeasons(),
    listSpheres(),
    listTasks(),
    listAllEntries(),
  ])

  return { settings, seasons, spheres, tasks, entries }
}
