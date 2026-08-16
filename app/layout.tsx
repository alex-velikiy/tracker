import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'

import { ServiceWorkerRegistration } from '@/components/service-worker'

import './globals.css'

// Inter, а не Geist из шаблона: у Geist нет кириллического набора,
// а весь интерфейс здесь русский.
const inter = Inter({
  variable: '--font-inter',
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
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
  // Приложение живёт на телефоне: под вырезами не должно быть белых полос
  viewportFit: 'cover',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ru" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <ServiceWorkerRegistration />
      </body>
    </html>
  )
}
