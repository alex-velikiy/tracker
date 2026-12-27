import type { IsoDate } from '@/lib/dates/day'
import type { DiaryAuthor, DiaryEntry } from '@/lib/types/domain'

/** Чтение дневника: поиск и разбивка по дням. Чистые функции. */

const normalize = (text: string) => text.toLowerCase().replaceAll('ё', 'е')

/** Подходят записи, где есть все слова запроса, в любом порядке и форме начала. */
export function searchDiary(
  entries: readonly DiaryEntry[],
  filter: { query?: string; author?: DiaryAuthor },
): DiaryEntry[] {
  const words = normalize(filter.query ?? '').split(/\s+/).filter(Boolean)
  return entries.filter((entry) => {
    if (filter.author !== undefined && entry.author !== filter.author) return false
    const text = normalize(entry.body)
    return words.every((word) => text.includes(word))
  })
}

export type DiaryDay = { date: IsoDate; entries: DiaryEntry[] }

/** Свежие дни сверху, внутри дня — в порядке записи. */
export function diaryDays(entries: readonly DiaryEntry[]): DiaryDay[] {
  const days = new Map<IsoDate, DiaryEntry[]>()
  for (const entry of entries) days.set(entry.date, [...(days.get(entry.date) ?? []), entry])
  return [...days]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, items]) => ({ date, entries: items.sort((a, b) => a.createdAt.localeCompare(b.createdAt)) }))
}

/** Первые `count` дней и сколько дней ещё осталось: день посередине не режем. */
export function firstDays(days: readonly DiaryDay[], count: number): { shown: DiaryDay[]; left: number } {
  return { shown: days.slice(0, count), left: Math.max(0, days.length - count) }
}
