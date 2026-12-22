/**
 * Мгновенный отклик при переходе. Страницы рендерятся на сервере, и раньше
 * после нажатия ничего не менялось, пока не придёт вся страница, — казалось,
 * что кнопка не сработала. Next показывает этот экран сразу, а ссылки меню
 * заранее подгружают его, так что переход начинается без паузы.
 */
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8" aria-busy="true" aria-live="polite">
      <div className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-900" />
      <div className="mt-8 h-7 w-40 animate-pulse rounded bg-slate-100 dark:bg-slate-900" />
      <div className="mt-6 space-y-3">
        <div className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-900" />
        <div className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-900" />
        <div className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-900" />
      </div>
      <p className="sr-only">Загружаем…</p>
    </main>
  )
}
