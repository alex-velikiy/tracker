import { Nav } from '@/components/nav'

/**
 * Мгновенный отклик при переходе. Страницы рендерятся на сервере, и раньше
 * после нажатия ничего не менялось, пока не придёт вся страница, — казалось,
 * что кнопка не сработала. Next показывает этот экран сразу, а ссылки меню
 * заранее подгружают его, так что переход начинается без паузы. Меню остаётся
 * на месте, чтобы экран не прыгал.
 */
export default function Loading() {
  return (
    <main className="page" aria-busy="true" aria-live="polite">
      <Nav current="" />
      <div className="mt-2 h-8 w-40 animate-pulse rounded-xl bg-line" />
      <div className="mt-6 space-y-3">
        <div className="card h-40 animate-pulse" />
        <div className="card h-20 animate-pulse" />
        <div className="card h-20 animate-pulse" />
      </div>
      <p className="sr-only">Загружаем…</p>
    </main>
  )
}
