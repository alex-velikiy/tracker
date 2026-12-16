import { createClient } from '@/lib/supabase/server'

/** Ключ для iPhone без самого ключа: только когда создан и когда приходили данные. */
export type HealthStatus = {
  hasToken: boolean
  createdAt: string | null
  lastUsedAt: string | null
}

export async function getHealthStatus(): Promise<HealthStatus> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('health_tokens')
    .select('created_at, last_used_at')
    .maybeSingle()

  if (error) throw new Error(`Не удалось загрузить подключение Apple Health: ${error.message}`)

  return {
    hasToken: data !== null,
    createdAt: data?.created_at ?? null,
    lastUsedAt: data?.last_used_at ?? null,
  }
}
