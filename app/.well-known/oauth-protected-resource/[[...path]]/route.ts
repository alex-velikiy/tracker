import { NextResponse } from 'next/server'

import { getSiteOrigin } from '@/lib/site-url'
import { supabaseUrl } from '@/lib/supabase/env'

/**
 * RFC 9728: где получить доступ к /api/mcp. Вход ведёт сервер OAuth самого
 * Supabase. `resource` обязан буква в букву совпадать с адресом, который
 * добавили в Claude. Из прав просим только email: openid требует
 * асимметричных ключей, а данные всё равно ограничивает база.
 */
export async function GET() {
  const origin = await getSiteOrigin()
  return NextResponse.json(
    {
      resource: `${origin}/api/mcp`,
      resource_name: 'Трекер саморазвития',
      authorization_servers: [`${supabaseUrl.replace(/\/$/, '')}/auth/v1`],
      bearer_methods_supported: ['header'],
      scopes_supported: ['email'],
    },
    { headers: { 'cache-control': 'no-store' } },
  )
}
