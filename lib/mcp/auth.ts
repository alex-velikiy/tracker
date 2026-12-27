import { z } from 'zod'

import type { BearerSession } from '@/lib/supabase/bearer'

const claimsSchema = z.object({ sub: z.uuid(), client_id: z.uuid() })
const userInfoSchema = z.object({ sub: z.uuid(), email: z.string().optional() })

export function readBearer(authorization: string | null): string | null {
  return authorization?.match(/^Bearer\s+([\w-]+\.[\w-]+\.[\w-]+)$/i)?.[1] ?? null
}

/**
 * Токен выдан приложению через страницу согласия, а не взят из сессии сайта?
 * Подпись здесь не проверяется — это делает Supabase в verifyBearer.
 */
export function readOauthClaims(token: string): { sub: string } | null {
  try {
    const payload: unknown = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'))
    const parsed = claimsSchema.safeParse(payload)
    return parsed.success ? { sub: parsed.data.sub } : null
  } catch {
    return null
  }
}

export type VerifyResult = { ok: true; session: BearerSession } | { ok: false; reason: 'invalid' | 'unavailable' }

/**
 * Проверка токена у Supabase на каждый запрос, а не только по подписи: так
 * кнопка «Отключить» действует сразу, а не когда истечёт часовой токен.
 */
export async function verifyBearer(
  token: string,
  env: { supabaseUrl: string; supabaseAnonKey: string },
  fetcher: typeof fetch = fetch,
): Promise<VerifyResult> {
  const claims = readOauthClaims(token)
  if (!claims) return { ok: false, reason: 'invalid' }

  let response: Response
  try {
    response = await fetcher(`${env.supabaseUrl}/auth/v1/oauth/userinfo`, {
      headers: { apikey: env.supabaseAnonKey, Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    return { ok: false, reason: 'unavailable' }
  }
  // Сбой Supabase — не повод просить человека входить заново.
  if (response.status >= 500 || response.status === 429) return { ok: false, reason: 'unavailable' }
  if (!response.ok) return { ok: false, reason: 'invalid' }

  const info = userInfoSchema.safeParse(await response.json().catch(() => null))
  if (!info.success || info.data.sub !== claims.sub) return { ok: false, reason: 'invalid' }
  return { ok: true, session: { token, user: { id: info.data.sub, email: info.data.email ?? null }, callId: crypto.randomUUID() } }
}
