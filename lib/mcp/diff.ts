/** «Было → стало» по полям: в ответ Claude и в журнал на сайте. */

type Value = string | number | boolean | null | undefined

function text(value: Value): string {
  if (value === null || value === undefined || value === '') return 'нет'
  if (typeof value === 'boolean') return value ? 'да' : 'нет'
  return typeof value === 'string' && !/^\d{4}-\d{2}-\d{2}$/.test(value) ? `«${value}»` : String(value)
}

/** Не передано — остаётся как было; null — очистить. */
export function keep<T>(next: T | undefined, current: T): T {
  return next === undefined ? current : next
}

export function describeChanges(rows: readonly (readonly [label: string, before: Value, after: Value])[]): string {
  const changed = rows.filter(([, before, after]) => text(before) !== text(after))
  return changed.length === 0
    ? 'без изменений'
    : changed.map(([label, before, after]) => `${label} ${text(before)} → ${text(after)}`).join(', ')
}
