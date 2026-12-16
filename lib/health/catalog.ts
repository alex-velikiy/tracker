import { SPHERE_COLORS } from '@/lib/ui/sphere-colors'

/**
 * Что команда на iPhone может прислать из Apple Health. Как и у WHOOP, это не
 * зашитые цели: показатель заводится при первом значении, а цель, название и
 * цвет пользователь меняет сам. Убранный в архив показатель не воскрешается.
 *
 * Ключ — имя поля в запросе от команды. Еду в Здоровье пишет Yazio.
 */
export const HEALTH_METRICS = [
  { key: 'calories', name: 'Калории', unit: 'ккал', colorIndex: 3 },
  { key: 'protein', name: 'Белки', unit: 'г', colorIndex: 2 },
  { key: 'carbs', name: 'Углеводы', unit: 'г', colorIndex: 5 },
  { key: 'fat', name: 'Жиры', unit: 'г', colorIndex: 1 },
  { key: 'steps', name: 'Шаги', unit: '', colorIndex: 4 },
] as const

export type HealthMetricKey = (typeof HEALTH_METRICS)[number]['key']

export function healthMetricColor(colorIndex: number): string {
  return SPHERE_COLORS[colorIndex % SPHERE_COLORS.length] ?? SPHERE_COLORS[0]
}
