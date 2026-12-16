import { HEALTH_METRICS, healthMetricColor, type HealthMetricKey } from '@/lib/health/catalog'

/**
 * Разбор запроса от команды на iPhone. Команда шлёт JSON вида
 * { "calories": 2134.5, "protein": "118,2", "date": "2026-12-17" }.
 *
 * Числа из «Команд» в русской локали могут прийти строкой с запятой и
 * пробелами («2 134,5») — такое тоже понимаем. Ноль и пустые значения
 * пропускаются: если еда ещё не записана, Здоровье отдаёт 0, и записывать его
 * в график нельзя — получится ложный провал.
 */

export type HealthValue = {
  key: HealthMetricKey
  name: string
  unit: string
  color: string
  value: number
}

export type ParsedHealthRequest =
  | { ok: true; date: string | null; values: HealthValue[] }
  | { ok: false; error: string }

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function parseHealthNumber(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  if (typeof raw !== 'string') return null
  const cleaned = raw.replace(/[\s  ]/g, '').replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null
  return Number(cleaned)
}

function round(value: number, key: HealthMetricKey): number {
  // Шаги и калории — целые, граммы — до десятых
  return key === 'steps' || key === 'calories' ? Math.round(value) : Math.round(value * 10) / 10
}

/**
 * «2026-12-17», а ещё то, что отдаёт «Команды», если вставить «Текущую
 * дату» без формата, — берём только явный ISO, остальное считаем «сегодня».
 */
function parseDate(raw: unknown): string | null | 'invalid' {
  if (raw === undefined || raw === null || raw === '') return null
  if (typeof raw !== 'string') return 'invalid'
  const trimmed = raw.trim().slice(0, 10)
  return DATE_PATTERN.test(trimmed) ? trimmed : 'invalid'
}

export function parseHealthRequest(body: unknown): ParsedHealthRequest {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, error: 'Ожидается JSON-объект' }
  }
  const record = body as Record<string, unknown>

  const date = parseDate(record.date)
  if (date === 'invalid') return { ok: false, error: 'Дата должна быть в виде ГГГГ-ММ-ДД' }

  const values: HealthValue[] = []
  for (const metric of HEALTH_METRICS) {
    if (!(metric.key in record)) continue
    const parsed = parseHealthNumber(record[metric.key])
    if (parsed === null || parsed <= 0 || parsed >= 1_000_000) continue
    values.push({
      key: metric.key,
      name: metric.name,
      unit: metric.unit,
      color: healthMetricColor(metric.colorIndex),
      value: round(parsed, metric.key),
    })
  }

  return { ok: true, date, values }
}

/** Ключ из заголовка Authorization: Bearer … или из поля token в теле. */
export function readHealthToken(authorization: string | null, body: unknown): string | null {
  const header = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1]
  if (header) return header
  if (typeof body === 'object' && body !== null && 'token' in body) {
    const token = (body as { token: unknown }).token
    if (typeof token === 'string' && token.trim() !== '') return token.trim()
  }
  return null
}
