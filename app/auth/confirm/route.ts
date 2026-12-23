import type { EmailOtpType } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'

import { safeNextPath } from '@/lib/auth/next-path'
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
 * Приземление magic link. Поддерживаются оба формата ссылки.
 *
 * `code` — то, что приходит с дефолтным шаблоном письма Supabase: ссылка ведёт
 * на /auth/v1/verify, GoTrue проверяет токен и возвращает сюда код PKCE.
 * Обмен требует code_verifier из куки, которую поставил signInWithOtp, поэтому
 * ссылку нужно открывать в том же браузере, где запрашивался вход.
 *
 * `token_hash` — путь для кастомного шаблона с {{ .TokenHash }} (доступен на
 * платных тарифах или со своим SMTP). Проверяется первым: он короче на один
 * редирект и не зависит от куки.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl

  const next = safeNextPath(searchParams.get('next')) ?? '/'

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
