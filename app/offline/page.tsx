import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Нет сети — Tracker',
}

/**
 * Страница-заглушка для офлайна. Показывается, только если в кэше нет даже
 * последней версии нужного экрана.
 *
 * Тон обычный: отсутствие сети — не провал пользователя, и упрекать его не за
 * что. Про то, что отметки не сохранятся, сказано прямо — молчание здесь было
 * бы хуже, отметка ушла бы в никуда.
 */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6 py-12">
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">
        Нет сети
      </h1>

      <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
        Экраны, которые вы открывали раньше, доступны для чтения. Отметки без
        сети не сохранятся — их нужно поставить, когда связь вернётся.
      </p>

      <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
        Серия из-за этого не оборвётся: сегодняшний день не считается пропущенным,
        пока он не закончился.
      </p>
    </main>
  )
}
