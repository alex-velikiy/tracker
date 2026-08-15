import type { EmailOtpType } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'

import { createClient } from '@/lib/supabase/server'

const EMAIL_OTP_TYPES = [
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
] as const satisfies readonly EmailOtpType[]

function isEmailOtpType(value: string | null): value is EmailOtpType {
  return value !== null && (EMAIL_OTP_TYPES as readonly string[]).includes(value)
}

/**
 * Приземление magic link.
 *
 * Основной путь — token_hash + verifyOtp: шаблон письма отдаёт ссылку сразу
 * сюда, и обмен происходит на сервере, где живёт сессионная кука.
 *
 * Ветка с `code` оставлена для дефолтного шаблона Supabase, который сначала
 * ведёт на /auth/v1/verify и возвращается уже с кодом.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl

  const rawNext = searchParams.get('next')
  const next = rawNext?.startsWith('/') ? rawNext : '/'

  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type')
  const code = searchParams.get('code')

  const supabase = await createClient()

  if (tokenHash && isEmailOtpType(type)) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
    if (!error) {
      return NextResponse.redirect(new URL(next, origin))
    }
    return redirectToLogin(origin, error.message)
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      return NextResponse.redirect(new URL(next, origin))
    }
    return redirectToLogin(origin, error.message)
  }

  return redirectToLogin(
    origin,
    'Ссылка недействительна или уже использована. Запросите новую.',
  )
}

function redirectToLogin(origin: string, message: string) {
  const url = new URL('/login', origin)
  url.searchParams.set('error', message)
  return NextResponse.redirect(url)
}
