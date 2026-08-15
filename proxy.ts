import type { NextRequest } from 'next/server'

import { updateSession } from '@/lib/supabase/session'

/**
 * В Next.js 16 файл middleware.ts переименован в proxy.ts, а экспорт —
 * в `proxy`. Рантайм всегда nodejs и не настраивается.
 */
export async function proxy(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: [
    // Всё, кроме статики и файлов с расширением: иначе редирект на /login
    // заблокирует CSS, JS и иконки для неавторизованного пользователя.
    '/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
