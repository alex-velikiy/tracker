import { describe, expect, it } from 'vitest'

import { looksLikeCredential } from '@/lib/diary/guard'
import { diaryDays, firstDays, searchDiary } from '@/lib/diary/view'
import type { DiaryEntry } from '@/lib/types/domain'

const entry = (id: string, date: string, body: string, author: 'me' | 'claude' = 'me'): DiaryEntry => ({
  id, date, body, author, createdAt: `2026-12-27T00:00:0${id}Z`, updatedAt: '', archivedAt: null,
})
const entries = [
  entry('3', '2026-12-27', 'Спорт был, чтения нет'),
  entry('1', '2026-12-27', 'Лёг поздно'),
  entry('2', '2026-12-25', 'Два дня без спорта', 'claude'),
]

describe('дневник', () => {
  it('поиск: все слова, ё как е, автор', () => {
    expect(searchDiary(entries, { query: 'спорт' }).map((item) => item.id)).toEqual(['3', '2'])
    expect(searchDiary(entries, { query: 'нет СПОРТ' }).map((item) => item.id)).toEqual(['3'])
    expect(searchDiary(entries, { query: 'лег' }).map((item) => item.id)).toEqual(['1'])
    expect(searchDiary(entries, { author: 'claude' }).map((item) => item.id)).toEqual(['2'])
    expect(searchDiary(entries, { query: '  ' })).toHaveLength(3)
  })

  it('дни: свежие сверху, внутри дня по порядку', () => {
    const days = diaryDays(entries)
    expect(days.map((day) => [day.date, day.entries.map((item) => item.id)])).toEqual([
      ['2026-12-27', ['1', '3']],
      ['2026-12-25', ['2']],
    ])
    expect(firstDays(days, 1)).toMatchObject({ left: 1, shown: [{ date: '2026-12-27' }] })
  })

  it('номер карты не пропускает, подходы и даты пропускает', () => {
    expect(looksLikeCredential(`карта ${'1234 '.repeat(4)}`)).toBe(true)
    expect(looksLikeCredential('1234'.repeat(4))).toBe(true)
    expect(looksLikeCredential('0x52908400098527886E0F7030069857D2E4169EE7')).toBe(true)
    expect(looksLikeCredential('подтягивания 12 12 10 10 8 8 6 6')).toBe(false)
    expect(looksLikeCredential('с 21.12.2026 по 27.12.2026, 21.12 27.12')).toBe(false)
    expect(looksLikeCredential('i want to become better every single day now')).toBe(false)
  })
})
