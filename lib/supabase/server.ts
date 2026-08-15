import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

import type { Database } from '@/lib/supabase/database.types'
import { supabaseAnonKey, supabaseUrl } from '@/lib/supabase/env'

/**
 * Клиент Supabase для Server Components, Server Actions и Route Handlers.
 *
 * Создаётся заново на каждый запрос: cookies() привязан к текущему запросу,
 * долгоживущий модульный синглтон делил бы сессию между пользователями.
 */
export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options)
          }
        } catch {
          // Вызов из Server Component: писать куки нельзя. Это нормально —
          // обновление сессии делает proxy.ts, здесь достаточно чтения.
        }
      },
    },
  })
}
