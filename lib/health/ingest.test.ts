import { describe, expect, it } from 'vitest'

import { parseHealthNumber, parseHealthRequest, readHealthToken } from '@/lib/health/ingest'

describe('parseHealthNumber', () => {
  it('понимает числа и строки из русской локали', () => {
    expect(parseHealthNumber(2134.5)).toBe(2134.5)
    expect(parseHealthNumber('2 134,5')).toBe(2134.5)
    expect(parseHealthNumber('118 ')).toBe(118)
    expect(parseHealthNumber('много')).toBeNull()
    expect(parseHealthNumber(null)).toBeNull()
  })
})

describe('parseHealthRequest', () => {
  it('берёт известные поля, округляет, пропускает нули и лишнее', () => {
    const result = parseHealthRequest({
      calories: '2 134,6',
      protein: 118.24,
      fat: 0,
      steps: '8 412',
      mood: 5,
      date: '2026-12-17',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.date).toBe('2026-12-17')
    expect(result.values.map((value) => [value.key, value.value])).toEqual([
      ['calories', 2135],
      ['protein', 118.2],
      ['steps', 8412],
    ])
    expect(result.values[0]).toMatchObject({ name: 'Калории', unit: 'ккал' })
    expect(result.values[0].color).toMatch(/^#[0-9a-fA-F]{6}$/)
  })

  it('без даты — сегодня, кривая дата — ошибка', () => {
    expect(parseHealthRequest({ calories: 100 })).toMatchObject({ ok: true, date: null })
    expect(parseHealthRequest({ calories: 100, date: '17 дек.' })).toMatchObject({ ok: false })
    expect(parseHealthRequest([1, 2])).toMatchObject({ ok: false })
  })
})

describe('readHealthToken', () => {
  it('из заголовка или из тела', () => {
    expect(readHealthToken('Bearer abc123', {})).toBe('abc123')
    expect(readHealthToken(null, { token: ' xyz ' })).toBe('xyz')
    expect(readHealthToken('Basic abc', {})).toBeNull()
  })
})
