import { createClient } from '@/lib/supabase/server'

/** Подключение WHOOP без токенов: то, что можно показывать на экране. */
export type WhoopStatus = {
  connected: boolean
  lastSyncedAt: string | null
  lastError: string | null
}

export async function getWhoopStatus(): Promise<WhoopStatus> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('whoop_connections')
    .select('disconnected_at, last_synced_at, last_error')
    .maybeSingle()

  if (error) throw new Error(`Не удалось загрузить подключение WHOOP: ${error.message}`)

  return {
    connected: data !== null && data.disconnected_at === null,
    lastSyncedAt: data?.last_synced_at ?? null,
    lastError: data?.last_error ?? null,
  }
}
