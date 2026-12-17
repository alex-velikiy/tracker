import { describe, expect, it } from 'vitest'

import type { IsoDate } from '@/lib/dates/day'

import { parsePlanText, sameTitleKey } from './import'

// Четверг: неделя начинается в понедельник 14-го.
const today = '2026-12-17' as IsoDate

describe('parsePlanText', () => {
  it('разбирает цель с полями и пунктами', () => {
    const result = parsePlanText(
      [
        'Цель: Вес 80 кг',
        'Зачем: сильнее',
        'Срок: 30.06.2027',
        'Показатель: Вес',
        '- Неделя: 4 тренировки',
        'След. неделя: замерить талию',
        'Сегодня: взвеситься',
        'Завтра: купить творог',
      ].join('\n'),
      today,
    )

    expect(result).toEqual({
      ok: true,
      looseItems: [],
      goals: [
        {
          title: 'Вес 80 кг',
          why: 'сильнее',
          targetDate: '2027-06-30',
          metricName: 'Вес',
          items: [
            { title: '4 тренировки', scope: 'week', date: '2026-12-14' },
            { title: 'замерить талию', scope: 'week', date: '2026-12-21' },
            { title: 'взвеситься', scope: 'day', date: '2026-12-17' },
            { title: 'купить творог', scope: 'day', date: '2026-12-18' },
          ],
        },
      ],
    })
  })

  it('пункты до первой цели и после «Без цели» ни к чему не привязаны', () => {
    const result = parsePlanText(
      ['Сегодня: почта', 'Цель: Устаз+', 'Неделя: 2 поста', 'Без цели', 'Завтра: стрижка'].join('\n'),
      today,
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.looseItems.map((item) => item.title)).toEqual(['почта', 'стрижка'])
    expect(result.goals[0].items.map((item) => item.title)).toEqual(['2 поста'])
  })

  it('пропускает пустые строки и комментарии, понимает ISO-дату', () => {
    const result = parsePlanText('# мой план\n\nЦель: Доход\nСрок: 2027-06-30\n', today)
    expect(result.ok && result.goals[0].targetDate).toBe('2027-06-30')
  })

  it('собирает ошибки с номерами строк', () => {
    const result = parsePlanText(
      ['Зачем: без цели', 'Цель: X', 'Срок: 31.02.2027', 'просто текст', 'Когда: потом', 'Сегодня:'].join('\n'),
      today,
    )
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors).toHaveLength(5)
    expect(result.errors[0]).toMatch(/^Строка 1:/)
    expect(result.errors[1]).toMatch(/^Строка 3: срок/)
    expect(result.errors[2]).toMatch(/^Строка 4: не понял/)
    expect(result.errors[3]).toMatch(/^Строка 5: неизвестное слово/)
    expect(result.errors[4]).toMatch(/^Строка 6: после двоеточия пусто/)
  })

  it('не принимает пустой текст', () => {
    expect(parsePlanText('  \n# только комментарий', today)).toEqual({
      ok: false,
      errors: ['Текст пустой: нет ни одной цели или пункта'],
    })
  })
})

describe('sameTitleKey', () => {
  it('не различает регистр, ё и лишние пробелы', () => {
    expect(sameTitleKey('  Ещё   Шаг ')).toBe(sameTitleKey('еще шаг'))
  })
})
