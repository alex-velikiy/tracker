import { redirect } from 'next/navigation'
import type { User } from '@supabase/supabase-js'

import { createClient } from '@/lib/supabase/server'

/**
 * Текущий пользователь или редирект на вход.
 *
 * Именно getUser(): он проверяет токен на сервере Supabase. getSession()
 * читает куки на доверии и для защиты данных не годится.
 */
export async function requireUser(): Promise<User> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  return user
}
