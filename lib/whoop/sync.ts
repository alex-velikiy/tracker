import type { WhoopTokens } from '@/lib/whoop/api'
import {
  fetchWhoopData,
  refreshWhoopTokens,
  WhoopApiError,
} from '@/lib/whoop/api'
import { WHOOP_METRICS, whoopMetricColor } from '@/lib/whoop/catalog'
import { whoopConfig, type WhoopConfig } from '@/lib/whoop/config'
import { syncStart, tokenNeedsRefresh, whoopValues } from '@/lib/whoop/transform'
import type { createClient } from '@/lib/supabase/server'

/**
 * Синхронизация WHOOP → metric_values. Работает от имени вошедшего
 * пользователя (его сессия и RLS), отдельного серверного ключа не нужно.
 */

type Supabase = Awaited<ReturnType<typeof createClient>>

export type WhoopSyncResult =
  | { status: 'ok'; saved: number }
  | { status: 'not_connected' }
  | { status: 'not_configured' }
  | { status: 'reconnect' }
  | { status: 'error'; message: string }

type Connection = {
  access_token: string
  refresh_token: string
  expires_at: string
  last_synced_at: string | null
}

async function loadConnection(supabase: Supabase): Promise<Connection | null> {
  const { data, error } = await supabase
    .from('whoop_connections')
    .select('access_token, refresh_token, expires_at, last_synced_at, disconnected_at')
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data || data.disconnected_at !== null || data.refresh_token === '') return null
  return data
}

export function tokenColumns(tokens: WhoopTokens, now: Date) {
  return {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_at: new Date(now.getTime() + tokens.expires_in * 1000).toISOString(),
    scope: tokens.scope,
  }
}

/**
 * Действующий access token. Refresh token одноразовый: если параллельный
 * запрос уже обновил его, наш запрос получит отказ — тогда берём из базы то,
 * что сохранил соседний.
 */
async function freshAccessToken(
  supabase: Supabase,
  userId: string,
  config: WhoopConfig,
  connection: Connection,
  now: Date,
  force: boolean,
): Promise<string | null> {
  if (!force && !tokenNeedsRefresh(connection.expires_at, now)) return connection.access_token

  try {
    const tokens = await refreshWhoopTokens({ config, refreshToken: connection.refresh_token })
    const { error } = await supabase
      .from('whoop_connections')
      .update(tokenColumns(tokens, now))
      .eq('user_id', userId)
    if (error) throw new Error(error.message)
    return tokens.access_token
  } catch (error) {
    if (!(error instanceof WhoopApiError)) throw error
    const latest = await loadConnection(supabase)
    if (latest && latest.refresh_token !== connection.refresh_token) return latest.access_token
    return null
  }
}

async function saveValues(
  supabase: Supabase,
  userId: string,
  values: ReturnType<typeof whoopValues>,
): Promise<number> {
  if (values.length === 0) return 0

  const { data: existing, error } = await supabase
    .from('metrics')
    .select('id, source_key, archived_at, sort_order')
    .eq('source', 'whoop')
  if (error) throw new Error(error.message)

  const byKey = new Map(existing.map((row) => [row.source_key, row]))
  const usedKeys = new Set(values.map((value) => value.key))
  const missing = WHOOP_METRICS.filter((metric) => usedKeys.has(metric.key) && !byKey.has(metric.key))

  if (missing.length > 0) {
    const { data: all, error: orderError } = await supabase.from('metrics').select('sort_order')
    if (orderError) throw new Error(orderError.message)
    const nextOrder = all.reduce((max, row) => Math.max(max, row.sort_order), -1) + 1

    const { data: created, error: insertError } = await supabase
      .from('metrics')
      .insert(
        missing.map((metric, index) => ({
          user_id: userId,
          name: metric.name,
          unit: metric.unit,
          color: whoopMetricColor(metric.colorIndex),
          sort_order: nextOrder + index,
          quick_entry: false,
          source: 'whoop',
          source_key: metric.key,
        })),
      )
      .select('id, source_key, archived_at, sort_order')
    if (insertError) throw new Error(insertError.message)
    for (const row of created) byKey.set(row.source_key, row)
  }

  const rows = values.flatMap((value) => {
    const metric = byKey.get(value.key)
    // Убранный в архив показатель пользователь видеть не хочет — не пишем.
    if (!metric || metric.archived_at !== null) return []
    return [{ user_id: userId, metric_id: metric.id, date: value.date, value: value.value }]
  })
  if (rows.length === 0) return 0

  const { error: upsertError } = await supabase
    .from('metric_values')
    .upsert(rows, { onConflict: 'metric_id,date' })
  if (upsertError) throw new Error(upsertError.message)

  return rows.length
}

export async function syncWhoop(
  supabase: Supabase,
  userId: string,
  timezone: string,
  now: Date = new Date(),
): Promise<WhoopSyncResult> {
  const config = whoopConfig()
  if (!config) return { status: 'not_configured' }

  const connection = await loadConnection(supabase)
  if (!connection) return { status: 'not_connected' }

  const markError = async (message: string | null, synced: boolean) => {
    await supabase
      .from('whoop_connections')
      .update({
        last_error: message,
        ...(synced ? { last_synced_at: now.toISOString() } : {}),
      })
      .eq('user_id', userId)
  }

  try {
    let token = await freshAccessToken(supabase, userId, config, connection, now, false)
    if (!token) {
      await markError('WHOOP больше не принимает вход — подключите заново', false)
      return { status: 'reconnect' }
    }

    const start = syncStart(connection.last_synced_at, now)
    let data
    try {
      data = await fetchWhoopData(token, start)
    } catch (error) {
      if (!(error instanceof WhoopApiError) || error.status !== 401) throw error
      token = await freshAccessToken(supabase, userId, config, connection, now, true)
      if (!token) {
        await markError('WHOOP больше не принимает вход — подключите заново', false)
        return { status: 'reconnect' }
      }
      data = await fetchWhoopData(token, start)
    }

    const saved = await saveValues(supabase, userId, whoopValues({ ...data, timezone }))
    await markError(null, true)
    return { status: 'ok', saved }
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 300) : 'Неизвестная ошибка'
    await markError(message, false)
    return { status: 'error', message }
  }
}
