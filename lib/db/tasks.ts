import { toTask } from '@/lib/db/mappers'
import { createClient } from '@/lib/supabase/server'
import type { Task } from '@/lib/types/domain'

export async function listTasks(): Promise<Task[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .order('created_at', { ascending: true })

  if (error) throw new Error(`Не удалось загрузить события: ${error.message}`)

  return data.map(toTask)
}

/** Сколько активных задач висит на сфере — нужно при её архивировании. */
export function countActiveTasksBySphere(tasks: Task[]): Map<string, number> {
  const counts = new Map<string, number>()

  for (const task of tasks) {
    if (task.archivedAt !== null) continue
    counts.set(task.sphereId, (counts.get(task.sphereId) ?? 0) + 1)
  }

  return counts
}
