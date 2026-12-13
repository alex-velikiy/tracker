import { NextResponse, type NextRequest } from 'next/server'

import { getUserSettings } from '@/lib/db/spheres'
import { getSiteOrigin } from '@/lib/site-url'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import { exchangeWhoopCode } from '@/lib/whoop/api'
import { WHOOP_STATE_COOKIE, whoopConfig, whoopRedirectUri } from '@/lib/whoop/config'
import { syncWhoop, tokenColumns } from '@/lib/whoop/sync'

/**
 * Возврат из WHOOP: сверяем state, меняем код на токены, сохраняем
 * подключение и сразу подтягиваем последние 90 дней.
 */
export async function GET(request: NextRequest) {
  const user = await requireUser()
  const origin = await getSiteOrigin()
  const back = (result: string) => {
    const response = NextResponse.redirect(new URL(`/overview/metrics?whoop=${result}`, origin))
    response.cookies.delete({ name: WHOOP_STATE_COOKIE, path: '/api/whoop' })
    return response
  }

  const config = whoopConfig()
  if (!config) return back('not_configured')

  const { searchParams } = request.nextUrl
  if (searchParams.get('error')) return back('denied')

  const state = searchParams.get('state')
  const expected = request.cookies.get(WHOOP_STATE_COOKIE)?.value
  const code = searchParams.get('code')
  if (!state || !expected || state !== expected || !code) return back('failed')

  const now = new Date()
  let tokens
  try {
    tokens = await exchangeWhoopCode({ config, code, redirectUri: whoopRedirectUri(origin) })
  } catch {
    return back('failed')
  }

  const supabase = await createClient()
  const { error } = await supabase.from('whoop_connections').upsert(
    {
      user_id: user.id,
      ...tokenColumns(tokens, now),
      connected_at: now.toISOString(),
      disconnected_at: null,
      last_synced_at: null,
      last_error: null,
    },
    { onConflict: 'user_id' },
  )
  if (error) return back('failed')

  const settings = await getUserSettings()
  const result = await syncWhoop(supabase, user.id, settings?.timezone ?? 'UTC', now)
  return back(result.status === 'ok' ? 'connected' : 'sync_failed')
}
