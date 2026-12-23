import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

import type { Database } from '@/lib/supabase/database.types'
import { supabaseAnonKey, supabaseUrl } from '@/lib/supabase/env'

/**
 * Пути, доступные без сессии.
 *
 * /offline обязан быть здесь: service worker кладёт его в кэш при установке,
 * то есть запрашивает ещё до того, как пользователь войдёт.
 *
 * /api/health вызывает команда на iPhone без сессии: вход там по личному
 * ключу, который проверяет база (ingest_health).
 *
 * /api/mcp и /.well-known — подключение Claude: там свой вход по токену, и на
 * запрос без него нужен ответ 401, а не редирект на /login.
 */
const PUBLIC_PATHS = ['/login', '/auth', '/offline', '/api/health', '/api/mcp', '/.well-known']

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  )
}

/**
 * Обновляет access-token в куках и закрывает приложение от неавторизованных.
 *
 * Осторожно с возвращаемым значением: @supabase/ssr требует отдать наружу
 * именно тот объект ответа, в который клиент записал свежие куки. Если создать
 * новый NextResponse и не перенести куки, обновлённый токен потеряется, и
 * пользователя будет разлогинивать примерно раз в час.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value)
        }
        supabaseResponse = NextResponse.next({ request })
        for (const { name, value, options } of cookiesToSet) {
          supabaseResponse.cookies.set(name, value, options)
        }
      },
    },
  })

  // getClaims() проверяет подпись токена и при необходимости обновляет его.
  // При асимметричных ключах Supabase — локально, без похода в Auth на каждый
  // переход (раньше здесь был getUser(), это лишний запрос через полмира).
  // getSession() читает куки на доверии и для защиты маршрутов не годится.
  const { data } = await supabase.auth.getClaims()
  const user = data?.claims?.sub ? { id: data.claims.sub } : null

  const { pathname } = request.nextUrl

  if (!user && !isPublicPath(pathname)) {
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = '/login'
    loginUrl.search = ''
    // Куда вернуть после входа
    if (pathname !== '/') {
      // С параметрами: у /oauth/consent в них номер запроса на доступ
      loginUrl.searchParams.set('next', pathname + request.nextUrl.search)
    }
    const redirectResponse = NextResponse.redirect(loginUrl)
    for (const cookie of supabaseResponse.cookies.getAll()) {
      redirectResponse.cookies.set(cookie)
    }
    return redirectResponse
  }

  if (user && pathname === '/login') {
    const homeUrl = request.nextUrl.clone()
    homeUrl.pathname = '/'
    homeUrl.search = ''
    const redirectResponse = NextResponse.redirect(homeUrl)
    for (const cookie of supabaseResponse.cookies.getAll()) {
      redirectResponse.cookies.set(cookie)
    }
    return redirectResponse
  }

  return supabaseResponse
}
