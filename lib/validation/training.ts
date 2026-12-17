import { z } from 'zod'

import { isoDateSchema } from '@/lib/types/domain'

/** За сколько дней назад можно дописать подходы — если забыл отметить вчера. */
export const SET_EDIT_DAYS = 7

export const programTextSchema = z
  .string()
  .max(6000, 'Программа слишком длинная')

/** Значение подхода: пусто — просто галочка; иначе число повторов или секунд. */
const optionalSetValue = z
  .string()
  .trim()
  .transform((value) => value.replace(',', '.'))
  .refine((value) => value === '' || /^\d{1,4}(\.\d{1,2})?$/.test(value), 'Число от 0 до 9999')
  .transform((value) => (value === '' ? null : Number(value)))

/** Вес на подход в кг: пусто — свой вес. */
const optionalSetWeight = z
  .string()
  .trim()
  .transform((value) => value.replace(',', '.'))
  .refine((value) => value === '' || /^\d{1,3}(\.\d{1,2})?$/.test(value), 'Вес от 0 до 999 кг')
  .transform((value) => (value === '' ? null : Number(value)))

export const setInputSchema = z.object({
  exerciseId: z.uuid(),
  date: isoDateSchema,
  setNo: z.coerce.number().int().min(1).max(10),
  value: optionalSetValue,
  weight: optionalSetWeight,
  done: z.enum(['0', '1']).transform((value) => value === '1'),
})
