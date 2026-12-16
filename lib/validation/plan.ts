import { z } from 'zod'

import { isoDateSchema, planScopeSchema } from '@/lib/types/domain'

/** Пустая строка из формы означает «не задано». */
function emptyToUndefined(value: unknown): unknown {
  return typeof value === 'string' && value.trim() === '' ? undefined : value
}

const optionalUuid = z.preprocess(emptyToUndefined, z.uuid('Неизвестное значение').optional())
const optionalDate = z.preprocess(emptyToUndefined, isoDateSchema.optional())

export const goalInputSchema = z.object({
  title: z.string().trim().min(1, 'Назови цель').max(120, 'Не длиннее 120 символов'),
  why: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(500, 'Не длиннее 500 символов').optional(),
  ),
  metricId: optionalUuid,
  targetDate: optionalDate,
})

export const goalUpdateSchema = goalInputSchema.extend({ id: z.uuid() })

export const planItemInputSchema = z.object({
  title: z.string().trim().min(1, 'Что нужно сделать?').max(200, 'Не длиннее 200 символов'),
  scope: planScopeSchema,
  date: isoDateSchema,
  goalId: optionalUuid,
})

export const idSchema = z.object({ id: z.uuid() })
