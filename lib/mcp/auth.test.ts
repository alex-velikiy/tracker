import { describe, expect, it, vi } from 'vitest'

import { readBearer, readOauthClaims, verifyBearer } from '@/lib/mcp/auth'

const SUB = '3f0e6c3e-7c1b-4c57-9d1d-0a5b4a1a7f10'
const CLIENT = '9b2d5a74-2f0e-4b7a-8a36-6d2f6b1c1e22'
const ENV = { supabaseUrl: 'https://db.example', supabaseAnonKey: 'anon' }

function token(payload: object): string {
  return ['{}', JSON.stringify(payload), 'sig'].map((part) => Buffer.from(part).toString('base64url')).join('.')
}

const oauthToken = token({ sub: SUB, client_id: CLIENT })
const answer = (status: number, body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch

describe('токен Claude', () => {
  it('берётся только из заголовка Bearer и только в виде JWT', () => {
    expect(readBearer(`Bearer ${oauthToken}`)).toBe(oauthToken)
    expect(readBearer('Bearer abc')).toBeNull()
    expect(readBearer(`Basic ${oauthToken}`)).toBeNull()
    expect(readBearer(null)).toBeNull()
  })

  it('токен обычного входа на сайт не подходит', async () => {
    const siteToken = token({ sub: SUB, role: 'authenticated' })
    const fetcher = answer(200, { sub: SUB })
    expect(readOauthClaims(siteToken)).toBeNull()
    expect(await verifyBearer(siteToken, ENV, fetcher)).toEqual({ ok: false, reason: 'invalid' })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('пользователь берётся из ответа Supabase', async () => {
    const result = await verifyBearer(oauthToken, ENV, answer(200, { sub: SUB, email: 'a@b.kz' }))
    expect(result).toEqual({ ok: true, session: { token: oauthToken, user: { id: SUB, email: 'a@b.kz' }, callId: expect.any(String) } })
  })

  it('отозванный токен и чужой ответ отклоняются', async () => {
    expect(await verifyBearer(oauthToken, ENV, answer(403, {}))).toEqual({ ok: false, reason: 'invalid' })
    expect(await verifyBearer(oauthToken, ENV, answer(200, { sub: CLIENT }))).toEqual({ ok: false, reason: 'invalid' })
  })

  it('сбой Supabase не выглядит как отказ во входе', async () => {
    expect(await verifyBearer(oauthToken, ENV, answer(503, {}))).toEqual({ ok: false, reason: 'unavailable' })
    const broken = vi.fn(async () => Promise.reject(new Error('net'))) as unknown as typeof fetch
    expect(await verifyBearer(oauthToken, ENV, broken)).toEqual({ ok: false, reason: 'unavailable' })
  })
})
