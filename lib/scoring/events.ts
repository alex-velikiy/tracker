import type { Entry } from '@/lib/types/domain'

/** Пометка компенсирующей записи: по ней видно, что разовое событие отменили. */
export const EVENT_UNDO_NOTE = 'Отмена разового события'

/**
 * Последняя за день отметка разового события, которую ещё не отменили.
 * Журнал только дописывается, поэтому отмена — запись с обратным знаком;
 * сколько отмен, столько последних отметок уже не в счёт.
 */
export function lastActiveEvent(entries: readonly Entry[], taskId: string, date: string): Entry | null {
  const own = entries
    .filter((entry) => entry.taskId === taskId && entry.date === date)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))

  const stack: Entry[] = []
  for (const entry of own) {
    if (entry.status === 'adhoc') stack.push(entry)
    else if (entry.status === 'adjustment' && entry.note === EVENT_UNDO_NOTE) stack.pop()
  }
  return stack.at(-1) ?? null
}

/** Сколько раз событие отмечено за день за вычетом отмен. */
export function activeEventCount(entries: readonly Entry[], taskId: string, date: string): number {
  return entries.reduce((count, entry) => {
    if (entry.taskId !== taskId || entry.date !== date) return count
    if (entry.status === 'adhoc') return count + 1
    if (entry.status === 'adjustment' && entry.note === EVENT_UNDO_NOTE) return count - 1
    return count
  }, 0)
}
