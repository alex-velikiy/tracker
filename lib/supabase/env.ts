import { z } from 'zod'

/**
 * Публичные переменные Supabase. Валидируются один раз при импорте, чтобы
 * отсутствующий .env.local падал понятной ошибкой на старте, а не «Invalid URL»
 * где-то в глубине клиента.
 *
 * Оба значения публичные по определению: anon/publishable ключ уезжает в браузер,
 * доступ ограничивают RLS-политики, а не секретность ключа.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
})

const parsed = publicEnvSchema.safeParse({
  // Обращение по полному имени обязательно: Next подставляет NEXT_PUBLIC_*
  // на этапе сборки только при статическом доступе к process.env.
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
})

if (!parsed.success) {
  throw new Error(
    'Не настроены переменные окружения Supabase. Скопируйте .env.example в .env.local ' +
      'и заполните значения из Supabase Dashboard → Project Settings → API.\n' +
      parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n'),
  )
}

export const supabaseUrl = parsed.data.NEXT_PUBLIC_SUPABASE_URL
export const supabaseAnonKey = parsed.data.NEXT_PUBLIC_SUPABASE_ANON_KEY
