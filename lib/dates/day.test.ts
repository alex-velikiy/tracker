import { describe, expect, it } from 'vitest'

import { addDaysToDate, currentDate, startOfIsoWeek } from '@/lib/dates/day'

const ALMATY = 'Asia/Almaty' // UTC+5, без перехода на летнее время
const CUTOFF = 4

describe('currentDate', () => {
  it('относит ночное действие к предыдущему дню', () => {
    // 01:30 17 августа по Алматы — это ещё «16 августа» для пользователя
    expect(currentDate(new Date('2026-08-16T20:30:00Z'), ALMATY, CUTOFF)).toBe(
      '2026-08-16',
    )
  })

  it('переключает день ровно в час среза', () => {
    // 03:59 по Алматы — ещё вчерашний день
    expect(currentDate(new Date('2026-08-16T22:59:00Z'), ALMATY, CUTOFF)).toBe(
      '2026-08-16',
    )
    // 04:00 по Алматы — уже новый
    expect(currentDate(new Date('2026-08-16T23:00:00Z'), ALMATY, CUTOFF)).toBe(
      '2026-08-17',
    )
  })

  it('при cutoff = 0 работает как обычная полночь', () => {
    expect(currentDate(new Date('2026-08-16T19:00:00Z'), ALMATY, 0)).toBe(
      '2026-08-17',
    )
  })

  it('переходит через границу месяца', () => {
    // 04:00 1 февраля по Алматы
    expect(currentDate(new Date('2026-01-31T23:00:00Z'), ALMATY, CUTOFF)).toBe(
      '2026-02-01',
    )
    // 03:00 1 февраля — ещё 31 января
    expect(currentDate(new Date('2026-01-31T22:00:00Z'), ALMATY, CUTOFF)).toBe(
      '2026-01-31',
    )
  })

  it('переходит через границу года', () => {
    expect(currentDate(new Date('2026-12-31T23:00:00Z'), ALMATY, CUTOFF)).toBe(
      '2027-01-01',
    )
    expect(currentDate(new Date('2026-12-31T22:00:00Z'), ALMATY, CUTOFF)).toBe(
      '2026-12-31',
    )
  })

  it('знает про 29 февраля в високосном году', () => {
    // 2028 високосный: после 28-го идёт 29-е
    expect(currentDate(new Date('2028-02-28T23:00:00Z'), ALMATY, CUTOFF)).toBe(
      '2028-02-29',
    )
    // 2026 невисокосный: после 28-го сразу 1 марта
    expect(currentDate(new Date('2026-02-28T23:00:00Z'), ALMATY, CUTOFF)).toBe(
      '2026-03-01',
    )
  })

  it('даёт разные даты для разных таймзон в один и тот же момент', () => {
    const moment = new Date('2026-08-16T20:30:00Z')
    expect(currentDate(moment, ALMATY, CUTOFF)).toBe('2026-08-16')
    expect(currentDate(moment, 'UTC', CUTOFF)).toBe('2026-08-16')
    // В Лос-Анджелесе это 13:30 того же дня
    expect(currentDate(moment, 'America/Los_Angeles', CUTOFF)).toBe('2026-08-16')
  })

  it('в день перевода часов переключает день по настенным часам', () => {
    // Берлин, 25 октября 2026 — конец летнего времени в 03:00 CEST.
    // 02:30 UTC = 03:30 по берлинским часам, это меньше cutoff = 4,
    // значит для пользователя ещё идёт 24-е.
    expect(
      currentDate(new Date('2026-10-25T02:30:00Z'), 'Europe/Berlin', CUTOFF),
    ).toBe('2026-10-24')

    // 03:30 UTC = 04:30 по часам, день уже переключился
    expect(
      currentDate(new Date('2026-10-25T03:30:00Z'), 'Europe/Berlin', CUTOFF),
    ).toBe('2026-10-25')
  })
})

describe('addDaysToDate', () => {
  it('переходит через границы месяца, года и високосного февраля', () => {
    expect(addDaysToDate('2026-01-31', 1)).toBe('2026-02-01')
    expect(addDaysToDate('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDaysToDate('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDaysToDate('2026-02-28', 1)).toBe('2026-03-01')
    expect(addDaysToDate('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDaysToDate('2028-03-01', -1)).toBe('2028-02-29')
  })

  it('не сбивается в день перевода часов', () => {
    // 29 марта 2026 — переход на летнее время в Европе
    expect(addDaysToDate('2026-03-28', 1)).toBe('2026-03-29')
    expect(addDaysToDate('2026-03-29', 1)).toBe('2026-03-30')
  })
})

describe('startOfIsoWeek', () => {
  it('от понедельника даёт сам понедельник', () => {
    // 10 августа 2026 — понедельник
    expect(startOfIsoWeek('2026-08-10')).toBe('2026-08-10')
  })

  it('от воскресенья даёт понедельник той же недели, а не следующей', () => {
    // 16 августа 2026 — воскресенье; неделя началась 10-го
    expect(startOfIsoWeek('2026-08-16')).toBe('2026-08-10')
  })

  it('от середины недели даёт её понедельник', () => {
    expect(startOfIsoWeek('2026-08-13')).toBe('2026-08-10')
  })

  it('переходит через границу месяца и года', () => {
    // 1 февраля 2026 — воскресенье
    expect(startOfIsoWeek('2026-02-01')).toBe('2026-01-26')
    // 1 января 2027 — пятница
    expect(startOfIsoWeek('2027-01-01')).toBe('2026-12-28')
  })
})
