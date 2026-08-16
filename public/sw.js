/*
 * Service worker: офлайн-режим для чтения.
 *
 * Принцип — «сеть первая, кэш как страховка». Приложение почти целиком
 * серверный рендер, поэтому свежесть важнее скорости: показать вчерашний
 * чек-лист как настоящий хуже, чем подождать полсекунды.
 *
 * Кэшируются только GET-навигации и статика. Server Actions ходят через POST и
 * сюда не попадают вовсе — отметка без сети не «сохранится тихо», а честно
 * не пройдёт.
 */

const VERSION = 'v1'
const PAGES_CACHE = `tracker-pages-${VERSION}`
const ASSETS_CACHE = `tracker-assets-${VERSION}`
const OFFLINE_URL = '/offline'

const CURRENT_CACHES = [PAGES_CACHE, ASSETS_CACHE]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PAGES_CACHE)
      .then((cache) => cache.add(OFFLINE_URL))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('tracker-') && !CURRENT_CACHES.includes(key))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

/*
 * Страницы содержат личные данные пользователя. Когда приложение оказывается на
 * экране входа, значит сессии больше нет — кэш страниц надо стереть, иначе
 * последний дашборд остался бы читаемым офлайн после выхода.
 */
self.addEventListener('message', (event) => {
  if (event.data?.type === 'clear-pages') {
    event.waitUntil(
      caches.delete(PAGES_CACHE).then(() =>
        caches.open(PAGES_CACHE).then((cache) => cache.add(OFFLINE_URL)),
      ),
    )
  }
})

function isAsset(url) {
  return (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.webmanifest'
  )
}

async function networkFirst(request) {
  try {
    const response = await fetch(request)

    // Кэшируем только удачные ответы: редирект на /login и страницы ошибок
    // офлайн показывать незачем.
    if (response.ok && response.type === 'basic') {
      const cache = await caches.open(PAGES_CACHE)
      cache.put(request, response.clone())
    }

    return response
  } catch {
    const cached = await caches.match(request)
    if (cached) return cached

    const offline = await caches.match(OFFLINE_URL)
    if (offline) return offline

    return new Response('Нет сети', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request)
  if (cached) return cached

  const response = await fetch(request)
  if (response.ok) {
    const cache = await caches.open(ASSETS_CACHE)
    cache.put(request, response.clone())
  }

  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event

  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Обмен кода из письма и выход не должны обслуживаться из кэша ни при каких
  // условиях: это разовые ссылки.
  if (url.pathname.startsWith('/auth/')) return

  if (isAsset(url)) {
    event.respondWith(cacheFirst(request))
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request))
  }
})
