import { SPHERE_COLORS } from '@/lib/ui/sphere-colors'

/**
 * Какие показатели создаёт синхронизация с WHOOP. Это не зашитые цели:
 * синхронизация только заводит показатель при первом значении, а цель, цвет и
 * название пользователь меняет сам. Убранный в архив показатель заново не
 * создаётся и не обновляется.
 */
export const WHOOP_METRICS = [
  { key: 'recovery', name: 'Восстановление', unit: '%', colorIndex: 2 },
  { key: 'sleep_hours', name: 'Сон', unit: 'ч', colorIndex: 4 },
  { key: 'strain', name: 'Нагрузка дня', unit: '', colorIndex: 3 },
  { key: 'resting_hr', name: 'Пульс покоя', unit: 'уд/мин', colorIndex: 5 },
  { key: 'hrv', name: 'HRV', unit: 'мс', colorIndex: 1 },
] as const

export type WhoopMetricKey = (typeof WHOOP_METRICS)[number]['key']

export function whoopMetricColor(colorIndex: number): string {
  return SPHERE_COLORS[colorIndex % SPHERE_COLORS.length] ?? SPHERE_COLORS[0]
}

/** Всё, что запрашиваем у пользователя. offline — чтобы получить refresh token. */
export const WHOOP_SCOPES = ['offline', 'read:recovery', 'read:sleep', 'read:cycles'] as const
