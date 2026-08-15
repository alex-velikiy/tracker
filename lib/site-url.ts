import { headers } from 'next/headers'

/**
 * Origin текущего запроса — база для ссылки в письме magic link.
 *
 * Берётся из заголовков, чтобы одинаково работать на localhost, в preview-
 * деплое Vercel и в проде без правки конфигов. NEXT_PUBLIC_SITE_URL нужен
 * только если приложение стоит за прокси, который не проставляет x-forwarded-*.
 */
export async function getSiteOrigin(): Promise<string> {
  const override = process.env.NEXT_PUBLIC_SITE_URL
  if (override) return override.replace(/\/$/, '')

  const headerList = await headers()
  const host = headerList.get('x-forwarded-host') ?? headerList.get('host')
  const proto =
    headerList.get('x-forwarded-proto') ??
    (host?.startsWith('localhost') ? 'http' : 'https')

  if (!host) {
    throw new Error('Не удалось определить origin: нет заголовка host')
  }

  return `${proto}://${host}`
}
