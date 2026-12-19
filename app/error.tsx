'use client'

/**
 * Экран ошибки вместо стандартной заглушки Next. Самая частая причина в
 * установленном приложении — после выкладки на телефоне осталась старая
 * версия страницы, и её кнопки больше не находят свои действия на сервере.
 * Перезагрузка подтягивает новую версию.
 */
export default function ErrorPage({
  retry,
}: {
  error: Error & { digest?: string }
  reset: () => void
  retry: () => void
}) {
  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-16 text-center">
      <p className="text-lg font-semibold text-slate-900 dark:text-slate-50">Что-то пошло не так</p>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
        Скорее всего, сайт обновился, а на телефоне осталась старая версия. Обнови страницу —
        отметки, которые уже сохранились, никуда не денутся.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white dark:bg-slate-100 dark:text-slate-900"
        >
          Обновить
        </button>
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-200"
        >
          Попробовать ещё раз
        </button>
      </div>
    </main>
  )
}
