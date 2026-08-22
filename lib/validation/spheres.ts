import { z } from 'zod'

import { SPHERE_COLORS } from '@/lib/ui/sphere-colors'
import { requiredIntField } from '@/lib/validation/form-fields'

/**
 * Мягкий предел числа активных сфер. Не запрет, а порог для предупреждения:
 * система с двенадцатью сферами разваливается на второй неделе, но решение
 * остаётся за пользователем (CLAUDE.md, раздел 7).
 */
export const SOFT_SPHERE_LIMIT = 5

export { SPHERE_COLORS, SPHERE_PALETTE } from '@/lib/ui/sphere-colors'

export const sphereInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Введите название')
    .max(60, 'Не длиннее 60 символов'),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Ожидается цвет в формате #rrggbb'),
  xpPerLevel: requiredIntField(
    z
      .number()
      .int('Только целое число')
      .min(1, 'Минимум 1')
      .max(100000, 'Слишком много'),
    'Укажите XP на уровень',
  ),
  // На сколько процентов дорожает каждый следующий уровень. 0 — все равны.
  levelGrowthPercent: requiredIntField(
    z
      .number()
      .int('Только целое число')
      .min(0, 'От 0 до 200')
      .max(200, 'Слишком крутой рост'),
    'Укажите рост стоимости уровня',
  ),
  // Пол по XP: ниже этой границы сфера не опускается. Без пола пользователь
  // уходит в минус на сотни и перестаёт открывать приложение.
  hpFloor: requiredIntField(
    z
      .number()
      .int('Только целое число')
      .max(0, 'Пол не может быть положительным')
      .min(-100000, 'Слишком мало'),
    'Укажите пол по XP',
  ),
})

export type SphereInput = z.infer<typeof sphereInputSchema>

export const sphereUpdateSchema = sphereInputSchema.extend({
  id: z.uuid(),
})

export const sphereIdSchema = z.object({ id: z.uuid() })

export const sphereReorderSchema = z.object({
  id: z.uuid(),
  direction: z.enum(['up', 'down']),
})

export const sphereDefaults = {
  color: SPHERE_COLORS[0],
  xpPerLevel: 100,
  levelGrowthPercent: 20,
  hpFloor: -50,
} satisfies Partial<SphereInput>
