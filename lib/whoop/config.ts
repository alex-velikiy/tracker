/**
 * Ключи приложения WHOOP (WHOOP Developer Dashboard). Секретные, поэтому без
 * NEXT_PUBLIC_: читаются только на сервере. Если не заданы, интеграция просто
 * выключена, а на странице показателей написано, что нужно настроить.
 */
export type WhoopConfig = { clientId: string; clientSecret: string }

export function whoopConfig(): WhoopConfig | null {
  const clientId = process.env.WHOOP_CLIENT_ID?.trim()
  const clientSecret = process.env.WHOOP_CLIENT_SECRET?.trim()
  if (!clientId || !clientSecret) return null
  return { clientId, clientSecret }
}

/** Адрес возврата после входа в WHOOP. Должен совпадать с указанным в кабинете. */
export function whoopRedirectUri(origin: string): string {
  return `${origin}/api/whoop/callback`
}

/** Кука со state на время входа в WHOOP. */
export const WHOOP_STATE_COOKIE = 'whoop_oauth_state'
