/**
 * Кому можно отдать доступ. Регистрация приложений в Supabase открытая (так
 * подключается Claude), поэтому назваться «Claude» может кто угодно. Имя —
 * не доказательство, доказательство — адрес, куда уйдёт код доступа: он
 * должен быть адресом самого Claude. Всё остальное страница согласия
 * отклоняет, даже если нажать «Разрешить».
 */
const ALLOWED_CALLBACKS = new Set([
  'https://claude.ai/api/mcp/auth_callback',
  'https://claude.com/api/mcp/auth_callback',
])

export function isAllowedCallback(uri: string | null | undefined): boolean {
  if (!uri) return false
  let url: URL
  try {
    url = new URL(uri)
  } catch {
    return false
  }
  if (url.username || url.password) return false
  return ALLOWED_CALLBACKS.has(`${url.origin}${url.pathname}`)
}
