import type { MetadataRoute } from 'next'

/**
 * Манифест PWA. Отдаётся как /manifest.webmanifest — путь исключён из matcher
 * в proxy.ts, иначе неавторизованный запрос за манифестом уезжал бы на /login,
 * и браузер не считал бы приложение устанавливаемым.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Tracker — система саморазвития',
    short_name: 'Tracker',
    description:
      'Личная система саморазвития: сферы, ежедневные отметки, XP и уровни',
    lang: 'ru',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#0f172a',
    categories: ['productivity', 'lifestyle'],
    icons: [
      {
        src: '/icons/192',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/512',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/512',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
