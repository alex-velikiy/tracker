import { z } from 'zod'

import { requiredIntField } from '@/lib/validation/form-fields'

export const SEASON_DEFAULT_LENGTH = 90

export const seasonInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Введите название')
    .max(60, 'Не длиннее 60 символов'),
  lengthDays: requiredIntField(
    z
      .number()
      .int('Только целое число')
      .min(1, 'Минимум 1 день')
      .max(366, 'Не длиннее года'),
    'Укажите длину сезона',
  ),
})

export const seasonUpdateSchema = seasonInputSchema.extend({
  id: z.uuid(),
})

export type SeasonInput = z.infer<typeof seasonInputSchema>

/** Название следующего сезона по номеру: «Сезон 2». */
export function nextSeasonName(seasonCount: number): string {
  return `Сезон ${seasonCount + 1}`
}
