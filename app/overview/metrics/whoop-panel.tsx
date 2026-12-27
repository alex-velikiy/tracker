import { disconnectWhoop, syncWhoopNow } from '@/app/overview/actions'
import type { WhoopStatus } from '@/lib/db/whoop'
import { WHOOP_METRICS } from '@/lib/whoop/catalog'

const buttonClass =
  'rounded-xl border border-line-strong px-3 py-2 text-sm text-ink-2 transition-colors hover:bg-sunken'
const primaryClass =
  'inline-block rounded-xl bg-accent px-4 py-2 text-sm font-medium text-on-accent transition-colors hover:bg-accent-strong'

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
      <h2 className="font-semibold text-ink">WHOOP</h2>
      <div className="card mt-3 space-y-3 p-4">
        {message ? (
          <p
            role="status"
            className={
              message.tone === 'ok'
                ? 'rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                : 'rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300'
            }
          >
            {message.text}
          </p>
        ) : null}

        {!configured ? (
          <p className="text-sm text-ink-2">
            Чтобы подключить браслет, добавьте в Vercel переменные WHOOP_CLIENT_ID и
            WHOOP_CLIENT_SECRET из кабинета разработчика WHOOP и выложите сайт заново.
          </p>
        ) : status?.connected ? (
          <>
            <p className="text-sm text-ink-2">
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
            <p className="text-sm text-ink-2">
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
