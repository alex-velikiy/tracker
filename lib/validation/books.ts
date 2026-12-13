import { z } from 'zod'

import { bookStatusSchema } from '@/lib/types/domain'
import { optionalIntField, requiredIntField } from '@/lib/validation/form-fields'

const optionalAuthor = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().max(120, 'Не длиннее 120 символов').optional(),
)

export const bookInputSchema = z.object({
  title: z.string().trim().min(1, 'Введите название').max(200, 'Не длиннее 200 символов'),
  author: optionalAuthor,
  totalPages: optionalIntField(
    z.number().int('Только целое число').min(1, 'Минимум 1').max(100000, 'Слишком много'),
  ),
  status: bookStatusSchema,
})

export const bookUpdateSchema = bookInputSchema.extend({ id: z.uuid() })

export const bookPageSchema = z.object({
  id: z.uuid(),
  page: requiredIntField(
    z.number().int('Только целое число').min(0, 'Не меньше 0').max(100000, 'Слишком много'),
    'Укажите страницу',
  ),
})

export const bookStatusChangeSchema = z.object({
  id: z.uuid(),
  status: bookStatusSchema,
})

export const BOOK_STATUS_LABELS = {
  planned: 'Хочу прочитать',
  reading: 'Читаю',
  done: 'Прочитал',
  dropped: 'Бросил',
} as const
