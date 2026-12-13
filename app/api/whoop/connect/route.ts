import { randomBytes } from 'node:crypto'

import { NextResponse } from 'next/server'

import { getSiteOrigin } from '@/lib/site-url'
import { requireUser } from '@/lib/supabase/auth'
import { whoopAuthorizeUrl } from '@/lib/whoop/api'
import { WHOOP_STATE_COOKIE, whoopConfig, whoopRedirectUri } from '@/lib/whoop/config'

/**
 * Начало подключения: случайный state в httpOnly-куке (защита от подмены
 * ответа) и переход на страницу входа WHOOP.
 */
export async function GET() {
  await requireUser()
  const origin = await getSiteOrigin()

  const config = whoopConfig()
  if (!config) {
    return NextResponse.redirect(new URL('/overview/metrics?whoop=not_configured', origin))
  }

  const state = randomBytes(16).toString('hex')
  const response = NextResponse.redirect(
    whoopAuthorizeUrl({ config, redirectUri: whoopRedirectUri(origin), state }),
  )
  response.cookies.set(WHOOP_STATE_COOKIE, state, {
    httpOnly: true,
    secure: origin.startsWith('https://'),
    sameSite: 'lax',
    path: '/api/whoop',
    maxAge: 600,
  })
  return response
}
