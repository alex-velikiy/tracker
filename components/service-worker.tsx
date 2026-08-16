'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

/**
 * Регистрация service worker.
 *
 * В разработке не регистрируется: закэшированная страница поверх горячей
 * перезагрузки — источник многочасовых недоумений.
 */
export function ServiceWorkerRegistration() {
  const pathname = usePathname()

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return
    if (!('serviceWorker' in navigator)) return

    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Регистрация не удалась — приложение работает как обычный сайт.
      // Ронять из-за этого страницу незачем.
    })
  }, [])

  useEffect(() => {
    if (pathname !== '/login') return
    if (!('serviceWorker' in navigator)) return

    // Мы на экране входа, значит сессии нет: страницы с личными данными,
    // осевшие в кэше, надо стереть.
    navigator.serviceWorker.ready
      .then((registration) => {
        registration.active?.postMessage({ type: 'clear-pages' })
      })
      .catch(() => {})
  }, [pathname])

  return null
}
