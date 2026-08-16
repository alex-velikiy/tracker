import { z } from 'zod'

/**
 * FormData всегда приносит строки. Эти обёртки приводят их к числам до
 * валидации, но без сюрпризов z.coerce.number(): пустая строка там
 * превращается в 0, из-за чего незаполненное поле молча проходит проверку
 * «минимум 0» вместо того, чтобы попросить его заполнить.
 */

function toNumberOrUndefined(value: unknown): unknown {
  if (value === null || value === undefined) return undefined
  if (typeof value === 'number') return value
  if (typeof value !== 'string') return value

  const trimmed = value.trim()
  if (trimmed === '') return undefined

  const parsed = Number(trimmed)
  return Number.isNaN(parsed) ? value : parsed
}

/**
 * Обязательное числовое поле: пустое значение даёт понятную ошибку.
 *
 * Внешний z.number() ловит undefined и выдаёт requiredMessage, и только потом
 * значение уходит в переданную схему с её собственными границами.
 */
export function requiredIntField<T extends z.ZodType<number, number>>(
  schema: T,
  requiredMessage: string,
) {
  return z.preprocess(
    toNumberOrUndefined,
    z.number({ error: requiredMessage }).pipe(schema),
  )
}

/** Необязательное числовое поле: пустая строка означает «не задано». */
export function optionalIntField<T extends z.ZodType<number, number>>(schema: T) {
  return z.preprocess(toNumberOrUndefined, schema.optional())
}

/** Необязательный текст: пустая строка означает «не задано». */
export const optionalText = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().max(2000, 'Слишком длинный текст').optional(),
)
