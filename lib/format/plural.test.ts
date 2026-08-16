import { describe, expect, it } from 'vitest'

import { plural, pluralize } from '@/lib/format/plural'

const day = ['день', 'дня', 'дней'] as const

describe('plural', () => {
  it('склоняет единицы', () => {
    expect(plural(1, ...day)).toBe('день')
    expect(plural(2, ...day)).toBe('дня')
    expect(plural(4, ...day)).toBe('дня')
    expect(plural(5, ...day)).toBe('дней')
    expect(plural(0, ...day)).toBe('дней')
  })

  it('знает про исключение 11-14', () => {
    expect(plural(11, ...day)).toBe('дней')
    expect(plural(12, ...day)).toBe('дней')
    expect(plural(13, ...day)).toBe('дней')
    expect(plural(14, ...day)).toBe('дней')
  })

  it('после исключения возвращается к обычному правилу', () => {
    expect(plural(21, ...day)).toBe('день')
    expect(plural(22, ...day)).toBe('дня')
    expect(plural(25, ...day)).toBe('дней')
    expect(plural(101, ...day)).toBe('день')
    expect(plural(111, ...day)).toBe('дней')
    expect(plural(112, ...day)).toBe('дней')
  })

  it('pluralize склеивает число и слово', () => {
    expect(pluralize(1, ...day)).toBe('1 день')
    expect(pluralize(13, ...day)).toBe('13 дней')
  })
})
