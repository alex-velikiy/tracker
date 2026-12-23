/**
 * Куда вернуть после входа. Только путь внутри сайта: `//evil.example` и
 * `/\evil.example` браузер считает адресом другого сайта, хотя строка и
 * начинается с косой черты.
 */
export function safeNextPath(value: string | null | undefined): string | undefined {
  if (!value || !value.startsWith('/')) return undefined
  if (/^\/[/\\]/.test(value) || /[\u0000-\u001f\\]/.test(value)) return undefined
  return value
}
