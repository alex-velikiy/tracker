import { describe, expect, it } from 'vitest'

import { sphereInputSchema } from '@/lib/validation/spheres'
import { looksLikeOutcome, taskInputSchema } from '@/lib/validation/tasks'

const SPHERE_ID = '22222222-2222-4222-8222-222222222222'

/** Значения приходят из FormData, то есть всегда строками. */
const dailyForm = {
  sphereId: SPHERE_ID,
  title: 'Тренировка',
  notes: '',
  kind: 'daily',
  xpFull: '15',
  xpMin: '5',
  xpMiss: '-5',
  restDaysPerWeek: '1',
}

const adhocForm = {
  sphereId: SPHERE_ID,
  title: 'Алкоголь',
  notes: '',
  kind: 'adhoc',
  xpValue: '-20',
  dailyCap: '',
}

describe('sphereInputSchema', () => {
  it('принимает строки из формы и отдаёт числа', () => {
    const result = sphereInputSchema.parse({
      name: '  Здоровье  ',
      color: '#3b82f6',
      xpPerLevel: '100',
      levelGrowthPercent: '20',
      hpFloor: '-50',
    })

    expect(result).toEqual({
      name: 'Здоровье',
      color: '#3b82f6',
      xpPerLevel: 100,
      levelGrowthPercent: 20,
      hpFloor: -50,
    })
  })

  it('не пропускает пустое число как ноль', () => {
    const result = sphereInputSchema.safeParse({
      name: 'Здоровье',
      color: '#3b82f6',
      xpPerLevel: '',
      levelGrowthPercent: '20',
      hpFloor: '-50',
    })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe('Укажите XP на уровень')
  })

  it('запрещает положительный пол по XP', () => {
    const result = sphereInputSchema.safeParse({
      name: 'Здоровье',
      color: '#3b82f6',
      xpPerLevel: '100',
      levelGrowthPercent: '20',
      hpFloor: '10',
    })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe('Пол не может быть положительным')
  })
})

describe('sphereInputSchema, рост уровня', () => {
  const base = {
    name: 'Здоровье',
    color: '#2a78d6',
    xpPerLevel: '100',
    hpFloor: '-50',
  }

  it('допускает ноль — это прежнее поведение с равными уровнями', () => {
    const result = sphereInputSchema.parse({ ...base, levelGrowthPercent: '0' })
    expect(result.levelGrowthPercent).toBe(0)
  })

  it('не пропускает отрицательный рост: уровни не должны дешеветь', () => {
    const result = sphereInputSchema.safeParse({ ...base, levelGrowthPercent: '-10' })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe('От 0 до 200')
  })

  it('не пропускает пустое поле как ноль', () => {
    const result = sphereInputSchema.safeParse({ ...base, levelGrowthPercent: '' })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe('Укажите рост стоимости уровня')
  })
})

describe('taskInputSchema, ежедневная задача', () => {
  it('разбирает форму целиком', () => {
    const result = taskInputSchema.parse(dailyForm)

    expect(result).toMatchObject({
      kind: 'daily',
      title: 'Тренировка',
      xpFull: 15,
      xpMin: 5,
      xpMiss: -5,
      restDaysPerWeek: 1,
    })
    // пустые notes означают «не задано», а не пустую строку
    expect(result.notes).toBeUndefined()
  })

  it('разрешает выключить минимальную версию', () => {
    const result = taskInputSchema.parse({ ...dailyForm, xpMin: '' })
    expect(result).toMatchObject({ kind: 'daily', xpMin: undefined })
  })

  it('не даёт минимальной версии стоить больше полной', () => {
    const result = taskInputSchema.safeParse({ ...dailyForm, xpMin: '20' })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe(
      'Минимальная версия не может стоить больше полной',
    )
  })

  it('требует, чтобы штраф был неположительным', () => {
    const result = taskInputSchema.safeParse({ ...dailyForm, xpMiss: '5' })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe('Штраф не может быть положительным')
  })

  it('допускает нулевой штраф — задача без наказания за пропуск', () => {
    const result = taskInputSchema.parse({ ...dailyForm, xpMiss: '0' })
    expect(result).toMatchObject({ kind: 'daily', xpMiss: 0 })
  })

  it('не выводит штраф из награды: они независимы', () => {
    const result = taskInputSchema.parse({
      ...dailyForm,
      xpFull: '15',
      xpMiss: '-1',
    })

    expect(result).toMatchObject({ xpFull: 15, xpMiss: -1 })
  })
})

describe('taskInputSchema, разовое событие', () => {
  it('разбирает отрицательное событие', () => {
    const result = taskInputSchema.parse(adhocForm)

    expect(result).toMatchObject({ kind: 'adhoc', xpValue: -20 })
    expect(result).not.toHaveProperty('xpMiss')
  })

  it('запрещает нулевое значение', () => {
    const result = taskInputSchema.safeParse({ ...adhocForm, xpValue: '0' })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe('Значение не может быть нулём')
  })

  it('разрешает кап только для положительных событий', () => {
    expect(
      taskInputSchema.safeParse({ ...adhocForm, xpValue: '10', dailyCap: '3' }).success,
    ).toBe(true)

    const negative = taskInputSchema.safeParse({ ...adhocForm, dailyCap: '3' })
    expect(negative.success).toBe(false)
    expect(negative.error?.issues[0].message).toBe(
      'Кап имеет смысл только для положительных событий',
    )
  })
})

describe('looksLikeOutcome', () => {
  it('узнаёт задачи-результаты, за которые нельзя начислять XP', () => {
    expect(looksLikeOutcome('Вес 78 кг')).toBe(true)
    expect(looksLikeOutcome('Пробежать 5 км из 5:00')).toBe(true)
    expect(looksLikeOutcome('Доход 300 000')).toBe(true)
  })

  it('не трогает задачи-действия', () => {
    expect(looksLikeOutcome('Тренировка')).toBe(false)
    expect(looksLikeOutcome('Прочитать главу')).toBe(false)
  })
})
