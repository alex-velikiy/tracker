import { createClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'

import { parseHealthRequest, readHealthToken } from '@/lib/health/ingest'
import type { Database, Json } from '@/lib/supabase/database.types'
import { supabaseAnonKey, supabaseUrl } from '@/lib/supabase/env'

/**
 * Приём данных из Apple Health. Запрос шлёт команда на iPhone, сессии у неё
 * нет: вход по личному ключу из «Показатели → Apple Health». Ключ проверяет
 * и значения пишет функция базы ingest_health (security definer), поэтому
 * здесь достаточно анонимного клиента — серверный ключ Supabase не нужен.
 *
 * Ответ — короткий текст: его показывает сама команда, если что-то не так.
 */

function reply(status: number, text: string) {
  return new NextResponse(text, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  })
}

export async function POST(request: NextRequest) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return reply(400, 'Трекер: тело запроса должно быть JSON')
  }

  const token = readHealthToken(request.headers.get('authorization'), body)
  if (!token) return reply(401, 'Трекер: нет ключа. Вставьте ключ из «Показатели → Apple Health»')

  const parsed = parseHealthRequest(body)
  if (!parsed.ok) return reply(400, `Трекер: ${parsed.error}`)
  if (parsed.values.length === 0) return reply(200, 'Трекер: новых данных нет')

  const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await supabase.rpc('ingest_health', {
    p_token: token,
    p_date: parsed.date,
    p_values: parsed.values as unknown as Json,
  })

  if (error) {
    if (error.code === '28000') return reply(401, 'Трекер: ключ не подходит. Создайте новый в «Показатели → Apple Health»')
    if (error.code === '22023') return reply(400, 'Трекер: дата или значения вне допустимого')
    return reply(500, 'Трекер: не удалось сохранить, попробуйте позже')
  }

  return reply(200, `Трекер: сохранено ${data}`)
}
