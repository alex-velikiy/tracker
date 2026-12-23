'use server'

import { z } from 'zod'

import { safeNextPath } from '@/lib/auth/next-path'
import { getSiteOrigin } from '@/lib/site-url'
import { createClient } from '@/lib/supabase/server'

export type SignInState =
  | { status: 'idle' }
  | { status: 'sent'; email: string }
  | { status: 'error'; message: string }

const signInSchema = z.object({
  // trim до проверки: пробелы при копипасте адреса — обычное дело
  email: z.string().trim().pipe(z.email('Неверный формат email')),
  next: z.string().optional().catch(undefined).transform(safeNextPath),
})

export async function signIn(
  _prevState: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const parsed = signInSchema.safeParse({
    email: formData.get('email'),
    next: formData.get('next') || undefined,
  })

  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0].message }
  }

  const { email, next } = parsed.data
  const origin = await getSiteOrigin()
  const redirectTo = new URL('/auth/confirm', origin)
  if (next) redirectTo.searchParams.set('next', next)

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: redirectTo.toString() },
  })

  if (error) {
    return { status: 'error', message: error.message }
  }

  return { status: 'sent', email }
}
