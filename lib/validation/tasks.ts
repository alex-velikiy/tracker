import { z } from 'zod'

import {
  optionalIntField,
  optionalText,
  requiredIntField,
} from '@/lib/validation/form-fields'

const baseFields = {
  sphereId: z.uuid('Выберите сферу'),
  title: z
    .string()
    .trim()
    .min(1, 'Введите название')
    .max(120, 'Не длиннее 120 символов'),
  notes: optionalText,
}

const dailySchema = z.object({
  ...baseFields,
  kind: z.literal('daily'),
  /** Награда за полное выполнение. */
  xpFull: requiredIntField(
    z.number().int('Только целое число').min(1, 'Минимум 1').max(10000, 'Слишком много'),
    'Укажите награду за выполнение',
  ),
  /** Награда за минимальную версию. Пусто — механика выключена. */
  xpMin: optionalIntField(
    z.number().int('Только целое число').min(1, 'Минимум 1').max(10000, 'Слишком много'),
  ),
  /**
   * Штраф за пропуск. Отдельное число, не выводится из xp_full: симметричные
   * штрафы бьют по мотивации сильнее, чем награды её поднимают.
   */
  xpMiss: requiredIntField(
    z
      .number()
      .int('Только целое число')
      .max(0, 'Штраф не может быть положительным')
      .min(-10000, 'Слишком много'),
    'Укажите штраф за пропуск',
  ),
  restDaysPerWeek: requiredIntField(
    z.number().int().min(0, 'Минимум 0').max(7, 'Максимум 7'),
    'Укажите число rest-дней',
  ),
})

const adhocSchema = z.object({
  ...baseFields,
  kind: z.literal('adhoc'),
  /** Значение при отметке. Может быть отрицательным — например, «алкоголь». */
  xpValue: requiredIntField(
    z
      .number()
      .int('Только целое число')
      .min(-10000, 'Слишком много')
      .max(10000, 'Слишком много')
      .refine((v) => v !== 0, 'Значение не может быть нулём'),
    'Укажите значение',
  ),
  /** Максимум начислений в день — защита от фарма повторением действия. */
  dailyCap: optionalIntField(
    z.number().int('Только целое число').min(1, 'Минимум 1').max(100, 'Слишком много'),
  ),
})

export const taskInputSchema = z
  .discriminatedUnion('kind', [dailySchema, adhocSchema])
  .superRefine((value, ctx) => {
    if (value.kind === 'daily') {
      if (value.xpMin !== undefined && value.xpMin > value.xpFull) {
        ctx.addIssue({
          code: 'custom',
          path: ['xpMin'],
          message: 'Минимальная версия не может стоить больше полной',
        })
      }
      return
    }

    if (value.dailyCap !== undefined && value.xpValue < 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['dailyCap'],
        message: 'Кап имеет смысл только для положительных событий',
      })
    }
  })

export type TaskInput = z.infer<typeof taskInputSchema>

export const taskIdSchema = z.object({ id: z.uuid() })

export const taskDefaults = {
  daily: { xpFull: 10, xpMiss: -5, restDaysPerWeek: 0 },
  adhoc: { xpValue: -10 },
}

/**
 * Задачи-результаты: XP должен начисляться только за то, что полностью под
 * контролем пользователя. «Сделал тренировку» — да, «вес 78 кг» — нет.
 * Не блокируем, но подсказываем (CLAUDE.md, раздел 7).
 */
const OUTCOME_HINTS = [
  'вес',
  'кг',
  'км',
  'калор',
  'ккал',
  'подписчик',
  'доход',
  'заработ',
  'выручк',
  'процент',
  'балл',
  'рейтинг',
  'оценк',
]

export function looksLikeOutcome(title: string): boolean {
  const lower = title.toLowerCase()
  return OUTCOME_HINTS.some((hint) => lower.includes(hint))
}
