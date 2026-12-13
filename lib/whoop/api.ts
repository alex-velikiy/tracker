import { z } from 'zod'

import { WHOOP_SCOPES } from '@/lib/whoop/catalog'
import type { WhoopConfig } from '@/lib/whoop/config'
import type { WhoopCycle, WhoopRecovery, WhoopSleep } from '@/lib/whoop/transform'

/**
 * Обращения к WHOOP API v2 (developer.whoop.com). Только сервер: здесь
 * участвует client secret.
 */

const OAUTH_BASE = 'https://api.prod.whoop.com/oauth/oauth2'
const API_BASE = 'https://api.prod.whoop.com/developer'

/** Ошибка ответа WHOOP с кодом: 401 значит, что токен больше не действует. */
export class WhoopApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'WhoopApiError'
  }
}

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().positive(),
  scope: z.string().optional().default(''),
})
export type WhoopTokens = z.infer<typeof tokenResponseSchema>

export function whoopAuthorizeUrl(input: {
  config: WhoopConfig
  redirectUri: string
  state: string
}): string {
  const url = new URL(`${OAUTH_BASE}/auth`)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('client_id', input.config.clientId)
  url.searchParams.set('redirect_uri', input.redirectUri)
  url.searchParams.set('scope', WHOOP_SCOPES.join(' '))
  url.searchParams.set('state', input.state)
  return url.toString()
}

async function requestTokens(body: Record<string, string>): Promise<WhoopTokens> {
  const response = await fetch(`${OAUTH_BASE}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
    cache: 'no-store',
  })
  if (!response.ok) {
    throw new WhoopApiError(`WHOOP не выдал токен (${response.status})`, response.status)
  }
  const parsed = tokenResponseSchema.safeParse(await response.json())
  if (!parsed.success) throw new WhoopApiError('Неожиданный ответ WHOOP на запрос токена', 502)
  return parsed.data
}

export function exchangeWhoopCode(input: {
  config: WhoopConfig
  code: string
  redirectUri: string
}): Promise<WhoopTokens> {
  return requestTokens({
    grant_type: 'authorization_code',
    code: input.code,
    redirect_uri: input.redirectUri,
    client_id: input.config.clientId,
    client_secret: input.config.clientSecret,
  })
}

/** Обновление токена. WHOOP ротирует refresh token: старый после этого недействителен. */
export function refreshWhoopTokens(input: {
  config: WhoopConfig
  refreshToken: string
}): Promise<WhoopTokens> {
  return requestTokens({
    grant_type: 'refresh_token',
    refresh_token: input.refreshToken,
    client_id: input.config.clientId,
    client_secret: input.config.clientSecret,
    scope: 'offline',
  })
}

async function apiGet(path: string, accessToken: string, params?: URLSearchParams): Promise<unknown> {
  const url = new URL(`${API_BASE}${path}`)
  if (params) url.search = params.toString()
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  })
  if (!response.ok) {
    throw new WhoopApiError(`WHOOP ответил ${response.status} на ${path}`, response.status)
  }
  return response.json()
}

const scoreStateSchema = z.enum(['SCORED', 'PENDING_SCORE', 'UNSCORABLE'])
const optionalNumber = z.number().optional()

const sleepSchema = z.object({
  id: z.string(),
  start: z.string(),
  end: z.string(),
  nap: z.boolean(),
  score_state: scoreStateSchema,
  score: z
    .object({
      stage_summary: z
        .object({
          total_in_bed_time_milli: optionalNumber,
          total_awake_time_milli: optionalNumber,
          total_no_data_time_milli: optionalNumber,
        })
        .optional(),
    })
    .nullish(),
}) satisfies z.ZodType<WhoopSleep>

const recoverySchema = z.object({
  cycle_id: z.number(),
  sleep_id: z.string(),
  created_at: z.string(),
  score_state: scoreStateSchema,
  score: z
    .object({
      recovery_score: optionalNumber,
      resting_heart_rate: optionalNumber,
      hrv_rmssd_milli: optionalNumber,
    })
    .nullish(),
}) satisfies z.ZodType<WhoopRecovery>

const cycleSchema = z.object({
  id: z.number(),
  start: z.string(),
  end: z.string().nullable(),
  score_state: scoreStateSchema,
  score: z.object({ strain: optionalNumber }).nullish(),
}) satisfies z.ZodType<WhoopCycle>

const MAX_PAGES = 20

/**
 * Все записи коллекции за период, по страницам по 25. Битые записи
 * пропускаются, а не роняют всю синхронизацию.
 */
async function fetchCollection<T>(
  path: string,
  schema: z.ZodType<T>,
  accessToken: string,
  start: Date,
): Promise<T[]> {
  const records: T[] = []
  let nextToken: string | null = null

  for (let page = 0; page < MAX_PAGES; page++) {
    const params = new URLSearchParams({ limit: '25', start: start.toISOString() })
    if (nextToken) params.set('nextToken', nextToken)

    const body = z
      .object({ records: z.array(z.unknown()), next_token: z.string().nullish() })
      .safeParse(await apiGet(path, accessToken, params))
    if (!body.success) throw new WhoopApiError(`Неожиданный ответ WHOOP на ${path}`, 502)

    for (const raw of body.data.records) {
      const record = schema.safeParse(raw)
      if (record.success) records.push(record.data)
    }

    nextToken = body.data.next_token ?? null
    if (!nextToken) break
  }

  return records
}

export async function fetchWhoopData(accessToken: string, start: Date) {
  const [sleeps, recoveries, cycles] = await Promise.all([
    fetchCollection('/v2/activity/sleep', sleepSchema, accessToken, start),
    fetchCollection('/v2/recovery', recoverySchema, accessToken, start),
    fetchCollection('/v2/cycle', cycleSchema, accessToken, start),
  ])
  return { sleeps, recoveries, cycles }
}

/** Отзыв доступа при отключении: WHOOP перестаёт принимать выданные токены. */
export async function revokeWhoopAccess(accessToken: string): Promise<void> {
  const response = await fetch(`${API_BASE}/v2/user/access`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  })
  if (!response.ok && response.status !== 401) {
    throw new WhoopApiError(`WHOOP не отозвал доступ (${response.status})`, response.status)
  }
}
