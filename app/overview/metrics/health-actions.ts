'use server'

import { createHash, randomBytes } from 'node:crypto'

import { revalidatePath } from 'next/cache'

import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'

export type HealthTokenState =
  | { status: 'idle' }
  | { status: 'created'; token: string }
  | { status: 'error'; message: string }

/**
 * Новый ключ для команды на iPhone. В базе остаётся только SHA-256, сам ключ
 * показывается один раз. Новый ключ заменяет старый — старая команда
 * перестаёт работать, это и есть способ «отключить» телефон.
 */
export async function createHealthToken(): Promise<HealthTokenState> {
  const user = await requireUser()
  const token = randomBytes(24).toString('base64url')
  const tokenHash = createHash('sha256').update(token, 'utf8').digest('hex')

  const supabase = await createClient()
  const { error } = await supabase.from('health_tokens').upsert(
    {
      user_id: user.id,
      token_hash: tokenHash,
      created_at: new Date().toISOString(),
      last_used_at: null,
    },
    { onConflict: 'user_id' },
  )

  if (error) return { status: 'error', message: error.message }

  revalidatePath('/overview/metrics')
  return { status: 'created', token }
}
