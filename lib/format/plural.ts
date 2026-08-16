/**
 * Русское склонение по числу: 1 день, 2 дня, 5 дней.
 *
 * Отдельная функция, потому что 11-14 ведут себя не так, как 1-4, и подстановка
 * «дн.» вместо этого выглядит как отписка в интерфейсе, который человек видит
 * каждый день.
 */
export function plural(count: number, one: string, few: string, many: string): string {
  const absolute = Math.abs(count)
  const mod100 = absolute % 100
  if (mod100 >= 11 && mod100 <= 14) return many

  const mod10 = absolute % 10
  if (mod10 === 1) return one
  if (mod10 >= 2 && mod10 <= 4) return few
  return many
}

/** «5 дней» одной строкой. */
export function pluralize(
  count: number,
  one: string,
  few: string,
  many: string,
): string {
  return `${count} ${plural(count, one, few, many)}`
}
