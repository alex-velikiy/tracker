import { NextResponse, type NextRequest } from 'next/server'

import { readBearer, verifyBearer } from '@/lib/mcp/auth'
import { handleRpc } from '@/lib/mcp/protocol'
import { SERVER_INFO, TOOLS } from '@/lib/mcp/tools'
import { getSiteOrigin } from '@/lib/site-url'
import { runWithBearer } from '@/lib/supabase/bearer'
import { supabaseAnonKey, supabaseUrl } from '@/lib/supabase/env'

/**
 * Адрес, который добавляют в Claude как свой коннектор. Вход — OAuth через
 * Supabase: без токена отвечаем 401 и показываем, где его получить, дальше
 * Claude сам открывает страницу согласия (/oauth/consent).
 */

const MAX_BODY = 100_000
const noStore = { 'cache-control': 'no-store' }

async function unauthorized(invalidToken: boolean) {
  const metadata = `${await getSiteOrigin()}/.well-known/oauth-protected-resource/api/mcp`
  const error = invalidToken ? 'error="invalid_token", ' : ''
  return NextResponse.json(
    { error: invalidToken ? 'invalid_token' : 'unauthorized' },
    { status: 401, headers: { ...noStore, 'www-authenticate': `Bearer ${error}resource_metadata="${metadata}", scope="email"` } },
  )
}

export async function POST(request: NextRequest) {
  const token = readBearer(request.headers.get('authorization'))
  if (!token) return unauthorized(request.headers.has('authorization'))

  const verified = await verifyBearer(token, { supabaseUrl, supabaseAnonKey })
  if (!verified.ok) {
    if (verified.reason === 'invalid') return unauthorized(true)
    return NextResponse.json({ error: 'temporarily_unavailable' }, { status: 503, headers: noStore })
  }

  const text = await request.text()
  if (text.length > MAX_BODY) return NextResponse.json({ error: 'too_large' }, { status: 413, headers: noStore })
  let message: unknown
  try {
    message = JSON.parse(text)
  } catch {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } },
      { status: 400, headers: noStore },
    )
  }

  const response = await runWithBearer(verified.session, () => handleRpc(message, TOOLS, SERVER_INFO))
  if (response === null) return new NextResponse(null, { status: 202, headers: noStore })
  return NextResponse.json(response, { headers: noStore })
}

/** Потока событий и сессий нет — по протоколу это 405. Но сначала вход. */
export async function GET(request: NextRequest) {
  if (!readBearer(request.headers.get('authorization'))) return unauthorized(false)
  return new NextResponse(null, { status: 405, headers: { ...noStore, allow: 'POST' } })
}
