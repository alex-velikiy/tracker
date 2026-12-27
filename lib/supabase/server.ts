import { createServerClient } from '@supabase/ssr'
import { createClient as createTokenClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

import { currentBearer } from '@/lib/supabase/bearer'
import type { Database } from '@/lib/supabase/database.types'
import { supabaseAnonKey, supabaseUrl } from '@/lib/supabase/env'

/**
 * Клиент Supabase для Server Components, Server Actions и Route Handlers.
 *
 * Создаётся заново на каждый запрос: cookies() привязан к текущему запросу,
 * долгоживущий модульный синглтон делил бы сессию между пользователями.
 */
export async function createClient() {
  const bearer = currentBearer()
  if (bearer) {
    // Запрос от Claude (lib/supabase/bearer.ts): кук нет, есть токен.
    return createTokenClient<Database>(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${bearer.token}`, 'x-tracker-call': bearer.callId } },
    })
  }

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
