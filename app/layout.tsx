import type { Metadata, Viewport } from 'next'
import { Onest } from 'next/font/google'

import { ServiceWorkerRegistration } from '@/components/service-worker'

import './globals.css'

// Onest: гротеск, который рисовали с кириллицей, — весь интерфейс здесь русский.
const onest = Onest({
  variable: '--font-app',
  subsets: ['latin', 'cyrillic'],
})

export const metadata: Metadata = {
  title: 'Tracker',
  description: 'Персональная система саморазвития',
  // Ссылка на манифест добавляется автоматически из app/manifest.ts
  icons: {
    apple: '/icons/180',
  },
  appleWebApp: {
    capable: true,
    title: 'Tracker',
    statusBarStyle: 'default',
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#eff2f6' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0e14' },
  ],
  // Приложение живёт на телефоне: под вырезами не должно быть белых полос
  viewportFit: 'cover',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ru" className={`${onest.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <ServiceWorkerRegistration />
      </body>
    </html>
  )
}
