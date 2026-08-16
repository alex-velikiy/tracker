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
    //
    // sw.js, manifest.webmanifest и /icons исключены отдельно: браузер
    // запрашивает их без учёта сессии. Редирект на /login сделал бы приложение
    // неустанавливаемым, service worker — нерегистрируемым, а иконку на
    // домашнем экране — пустой.
    '/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
