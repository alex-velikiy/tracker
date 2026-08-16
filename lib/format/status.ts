import type { EntryStatus } from '@/lib/types/domain'

/** Подписи статусов журнала. Record без индексной сигнатуры: забыть новый
 *  статус компилятор не даст. */
export const STATUS_LABELS: Record<EntryStatus, string> = {
  full: 'сделано',
  min: 'минимум',
  missed: 'пропуск',
  rest: 'rest-день',
  adhoc: 'разовое',
  adjustment: 'корректировка',
  cleared: 'отметка снята',
}

/** XP со знаком: «+15», «−5», «0». Минус — типографский, не дефис. */
export function formatDelta(xpDelta: number): string {
  if (xpDelta === 0) return '0'
  return xpDelta > 0 ? `+${xpDelta}` : `−${Math.abs(xpDelta)}`
}
