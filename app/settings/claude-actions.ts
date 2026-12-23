'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import type { FormState } from '@/lib/actions/state'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'

/** Отзыв доступа. Действует сразу: /api/mcp сверяет каждый запрос с Supabase. */
export async function disconnectClaude(_prev: FormState, formData: FormData): Promise<FormState> {
  const clientIds = z.array(z.uuid()).min(1).safeParse(formData.getAll('clientId'))
  if (!clientIds.success) return { status: 'error', message: 'Подключение не найдено, обновите страницу' }

  await requireUser()
  const supabase = await createClient()
  for (const clientId of clientIds.data) {
    const { error } = await supabase.auth.oauth.revokeGrant({ clientId })
    if (error) return { status: 'error', message: `Не отключилось: ${error.message}` }
  }

  revalidatePath('/settings')
  return { status: 'success', message: 'Claude отключён' }
}
