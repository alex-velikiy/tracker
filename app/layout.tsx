import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'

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
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ru" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  )
}
