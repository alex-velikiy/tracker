import { z } from 'zod'

import { isoDateSchema } from '@/lib/types/domain'

/** Пустой ответ — это «не заполнял», а не пустая строка в базе. */
const answer = z
  .string()
  .trim()
  .max(1000, 'Не длиннее 1000 символов')
  .transform((value) => (value === '' ? null : value))

export const reviewInputSchema = z.object({
  weekStart: isoDateSchema,
  wentWell: answer,
  gotInWay: answer,
  focus: answer,
  steps: z.string().max(3000, 'Шагов слишком много'),
})

/** Сколько шагов на неделю можно записать за раз. */
export const MAX_REVIEW_STEPS = 15
export const MAX_STEP_LENGTH = 200
