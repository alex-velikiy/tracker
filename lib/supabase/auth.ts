import { redirect } from 'next/navigation'
import { cache } from 'react'

import { currentBearer } from '@/lib/supabase/bearer'
import { createClient } from '@/lib/supabase/server'

export type AuthUser = { id: string; email: string | null }

/**
 * Текущий пользователь или редирект на вход.
 *
 * getClaims(), а не getSession(): он проверяет подпись токена. При
 * асимметричных ключах Supabase проверка идёт локально, без запроса к серверу
 * Auth, — это заметно быстрее getUser(), который ходил в Auth на каждой
 * странице (и ещё раз в proxy). При старом симметричном ключе getClaims сам
 * делает тот же запрос, что getUser, так что безопасность не хуже.
 *
 * cache() — один разбор токена на запрос, сколько бы раз страница и её
 * компоненты ни спросили пользователя.
 */
export const requireUser = cache(async (): Promise<AuthUser> => {
  const bearer = currentBearer()
  if (bearer) return bearer.user

  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  const claims = data?.claims

  if (error || !claims?.sub) redirect('/login')

  return { id: claims.sub, email: typeof claims.email === 'string' ? claims.email : null }
})
