import { z } from 'zod'

import { isoDateSchema } from '@/lib/types/domain'
import { SPHERE_COLORS } from '@/lib/ui/sphere-colors'

/**
 * Дробное число из формы. На телефоне с русской раскладкой десятичный
 * разделитель — запятая, поэтому «73,4» принимается наравне с «73.4».
 * Пустая строка означает «не задано».
 */
function toDecimalOrUndefined(value: unknown): unknown {
  if (value === null || value === undefined) return undefined
  if (typeof value === 'number') return value
  if (typeof value !== 'string') return value

  const trimmed = value.trim().replace(/\s/g, '').replace(',', '.')
  if (trimmed === '') return undefined

  const parsed = Number(trimmed)
  return Number.isNaN(parsed) ? value : parsed
}

const decimal = z
  .number({ error: 'Нужно число' })
  .refine((value) => Number.isFinite(value) && Math.abs(value) < 1_000_000_000, 'Слишком большое число')

export const optionalDecimalField = z.preprocess(toDecimalOrUndefined, decimal.optional())
export const requiredDecimalField = z.preprocess(
  toDecimalOrUndefined,
  z.number({ error: 'Введите число' }).pipe(decimal),
)

const optionalDate = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  isoDateSchema.optional(),
)

/** Чекбокс в FormData: есть поле — включён, нет — выключен. */
const checkbox = z.preprocess((value) => value === 'on' || value === 'true', z.boolean())

export const metricInputSchema = z
  .object({
    name: z.string().trim().min(1, 'Введите название').max(60, 'Не длиннее 60 символов'),
    unit: z.string().trim().max(12, 'Не длиннее 12 символов').default(''),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Ожидается цвет в формате #rrggbb'),
    startValue: optionalDecimalField,
    startDate: optionalDate,
    targetValue: optionalDecimalField,
    targetDate: optionalDate,
    higherIsBetter: z.preprocess((value) => value !== 'false', z.boolean()),
    quickEntry: checkbox,
  })
  .refine((data) => data.targetDate === undefined || data.targetValue !== undefined, {
    message: 'Срок без целевого значения не имеет смысла',
    path: ['targetValue'],
  })
  .refine(
    (data) =>
      data.startDate === undefined ||
      data.targetDate === undefined ||
      data.startDate < data.targetDate,
    { message: 'Срок должен быть позже старта', path: ['targetDate'] },
  )

export type MetricInput = z.infer<typeof metricInputSchema>

export const metricIdSchema = z.object({ id: z.uuid() })

export const metricDefaults = {
  color: SPHERE_COLORS[0],
} as const

/** Быстрый ввод: дата и значения по показателям, пустые поля пропускаются. */
export const quickEntryDateSchema = isoDateSchema

export { QUICK_ENTRY_PREFIX } from '@/lib/metrics/quick-entry'
