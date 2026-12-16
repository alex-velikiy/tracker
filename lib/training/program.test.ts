import { describe, expect, it } from 'vitest'

import { formatProgram, parseProgram } from '@/lib/training/program'
import type { WorkoutDay, WorkoutExercise } from '@/lib/types/domain'

const USER = '00000000-0000-4000-8000-000000000999'

describe('parseProgram', () => {
  it('разбирает дни и упражнения', () => {
    const result = parseProgram(`
# моя программа
Пн — Верх тела
Подтягивания: 4 × 5–8 | медленно вниз
- Отжимания: 3x10-15
Прогулка: 30 мин

среда: Ноги
1. Приседания 4 х 15–20
`)
    expect(result).toEqual({
      ok: true,
      days: [
        {
          weekday: 1,
          title: 'Верх тела',
          exercises: [
            { name: 'Подтягивания', sets: 4, target: '5–8', note: 'медленно вниз' },
            { name: 'Отжимания', sets: 3, target: '10-15', note: null },
            { name: 'Прогулка', sets: 1, target: '30 мин', note: null },
          ],
        },
        {
          weekday: 3,
          title: 'Ноги',
          exercises: [{ name: 'Приседания', sets: 4, target: '15–20', note: null }],
        },
      ],
    })
  })

  it('сортирует дни по неделе и даёт название по умолчанию', () => {
    const result = parseProgram('Пт\nПланка: 3 × 30 сек\nВт — Лёгкий день')
    expect(result.ok && result.days.map((day) => [day.weekday, day.title])).toEqual([
      [2, 'Лёгкий день'],
      [5, 'Тренировка'],
    ])
  })

  it('не путает слово, начинающееся как день недели', () => {
    const result = parseProgram('Пн — Верх\nВсё что есть: 2 × 10')
    expect(result.ok && result.days[0].exercises[0].name).toBe('Всё что есть')
  })

  it('сообщает об ошибках с номером строки', () => {
    const result = parseProgram('Подтягивания: 3 × 5\nПн — Верх\nПн — Ещё раз\nОтжимания: 12 × 10')
    expect(result).toEqual({
      ok: false,
      errors: [
        'Строка 1: сначала день недели, например «Пн — Верх тела»',
        'Строка 3: понедельник уже есть выше',
        'Строка 4: подходов должно быть от 1 до 10',
      ],
    })
  })
})

describe('formatProgram', () => {
  it('собирает текст, который разбирается обратно в то же самое', () => {
    const days: WorkoutDay[] = [
      { id: '00000000-0000-4000-8000-000000000002', userId: USER, weekday: 3, title: 'Ноги', sortOrder: 1, archivedAt: null },
      { id: '00000000-0000-4000-8000-000000000001', userId: USER, weekday: 1, title: 'Верх', sortOrder: 0, archivedAt: null },
    ]
    const exercises: WorkoutExercise[] = [
      { id: '00000000-0000-4000-8000-000000000011', userId: USER, dayId: days[1].id, name: 'Подтягивания', sets: 4, target: '5–8', note: 'медленно', sortOrder: 0, archivedAt: null },
      { id: '00000000-0000-4000-8000-000000000012', userId: USER, dayId: days[1].id, name: 'Вис', sets: 2, target: null, note: null, sortOrder: 1, archivedAt: null },
      { id: '00000000-0000-4000-8000-000000000013', userId: USER, dayId: days[0].id, name: 'Прогулка', sets: 1, target: '30 мин', note: null, sortOrder: 0, archivedAt: null },
    ]

    const text = formatProgram(days, exercises)
    expect(text).toBe('Пн — Верх\nПодтягивания: 4 × 5–8 | медленно\nВис: 2 ×\n\nСр — Ноги\nПрогулка: 30 мин')

    const parsed = parseProgram(text)
    expect(parsed.ok && parsed.days[0].exercises[1]).toEqual({ name: 'Вис', sets: 2, target: null, note: null })
  })
})
