import { z } from 'zod'

import { requiredIntField } from '@/lib/validation/form-fields'

/**
 * Список таймзон берётся из Intl, а не зашивается в код: он всегда актуален и
 * не требует поддержки. Часть окружений его не отдаёт — тогда остаётся
 * короткий запасной список.
 */
const FALLBACK_TIMEZONES = [
  'UTC',
  'Europe/Moscow',
  'Europe/Kaliningrad',
  'Europe/Samara',
  'Asia/Almaty',
  'Asia/Tashkent',
  'Asia/Yekaterinburg',
  'Asia/Novosibirsk',
  'Asia/Vladivostok',
]

export function listTimezones(): string[] {
  const supported =
    typeof Intl.supportedValuesOf === 'function'
      ? Intl.supportedValuesOf('timeZone')
      : []

  return supported.length > 0 ? [...supported] : FALLBACK_TIMEZONES
}

function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat('ru-RU', { timeZone: timezone })
    return true
  } catch {
    return false
  }
}

export const settingsInputSchema = z.object({
  timezone: z
    .string()
    .trim()
    .min(1, 'Выберите таймзону')
    .refine(isValidTimezone, 'Неизвестная таймзона'),
  dayCutoffHour: requiredIntField(
    z
      .number()
      .int('Только целое число')
      .min(0, 'От 0 до 23')
      .max(23, 'От 0 до 23'),
    'Укажите час смены дня',
  ),
})

export type SettingsInput = z.infer<typeof settingsInputSchema>
