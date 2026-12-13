import { disconnectWhoop, syncWhoopNow } from '@/app/overview/actions'
import type { WhoopStatus } from '@/lib/db/whoop'
import { WHOOP_METRICS } from '@/lib/whoop/catalog'

const buttonClass =
  'rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
const primaryClass =
  'inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white'

/** Что показать после возврата из WHOOP (параметр ?whoop=). */
const RESULT_MESSAGES: Record<string, { text: string; tone: 'ok' | 'error' }> = {
  connected: { text: 'WHOOP подключён, данные за последние 90 дней загружены.', tone: 'ok' },
  sync_failed: {
    text: 'WHOOP подключён, но загрузить данные не вышло. Нажмите «Обновить сейчас».',
    tone: 'error',
  },
  denied: { text: 'Доступ в WHOOP не выдан — подключение отменено.', tone: 'error' },
  failed: { text: 'Не удалось подключить WHOOP. Попробуйте ещё раз.', tone: 'error' },
  not_configured: { text: 'Ключи приложения WHOOP не заданы в Vercel.', tone: 'error' },
}

function formatSyncTime(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone: timezone,
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

export function WhoopPanel({
  configured,
  status,
  result,
  timezone,
}: {
  configured: boolean
  status: WhoopStatus | null
  result: string | undefined
  timezone: string
}) {
  const message = result ? RESULT_MESSAGES[result] : undefined

  return (
    <section className="mt-10">
      <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">WHOOP</h2>
      <div className="mt-3 space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
        {message ? (
          <p
            role="status"
            className={
              message.tone === 'ok'
                ? 'rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                : 'rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300'
            }
          >
            {message.text}
          </p>
        ) : null}

        {!configured ? (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Чтобы подключить браслет, добавьте в Vercel переменные WHOOP_CLIENT_ID и
            WHOOP_CLIENT_SECRET из кабинета разработчика WHOOP и выложите сайт заново.
          </p>
        ) : status?.connected ? (
          <>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Подключён.{' '}
              {status.lastSyncedAt
                ? `Последнее обновление: ${formatSyncTime(status.lastSyncedAt, timezone)}.`
                : 'Данные ещё не загружались.'}{' '}
              Обновляется само при открытии обзора, не чаще раза в три часа.
            </p>
            {status.lastError ? (
              <p className="text-sm text-red-700 dark:text-red-300">{status.lastError}</p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <form action={syncWhoopNow}>
                <button type="submit" className={buttonClass}>
                  Обновить сейчас
                </button>
              </form>
              <a href="/api/whoop/connect" className={buttonClass}>
                Подключить заново
              </a>
              <form action={disconnectWhoop}>
                <button type="submit" className={buttonClass}>
                  Отключить
                </button>
              </form>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Браслет будет сам присылать показатели:{' '}
              {WHOOP_METRICS.map((metric) => metric.name.toLowerCase()).join(', ')}. Каждый
              появится отдельным показателем, ненужный можно убрать в архив.
            </p>
            <a href="/api/whoop/connect" className={primaryClass}>
              Подключить WHOOP
            </a>
          </>
        )}
      </div>
    </section>
  )
}
