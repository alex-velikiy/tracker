const MONTHS_GENITIVE = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
]

/** «13 декабря» или «13 декабря 2027», если год не текущий. */
export function formatLongDate(date: string, currentYear?: string): string {
  const [year, month, day] = date.split('-')
  const base = `${Number(day)} ${MONTHS_GENITIVE[Number(month) - 1]}`
  return currentYear !== undefined && year !== currentYear ? `${base} ${year}` : base
}
