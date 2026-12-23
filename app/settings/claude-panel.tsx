import { ClaudeDisconnect } from '@/app/settings/claude-disconnect'
import { listAssistantLog } from '@/lib/db/assistant-log'
import { getSiteOrigin } from '@/lib/site-url'
import { createClient } from '@/lib/supabase/server'

/**
 * Подключение Claude: адрес для коннектора, кто подключён, что записано из
 * чата. Если Supabase не ответил, панель это говорит, а остальные настройки
 * работают.
 */
export async function ClaudePanel({ timezone }: { timezone: string }) {
  const supabase = await createClient()
  const [origin, grants, log] = await Promise.all([
    getSiteOrigin(),
    supabase.auth.oauth.listGrants().catch(() => ({ data: null, error: true as const })),
    listAssistantLog().catch(() => null),
  ])
  const clientIds = (grants.data ?? []).map((grant) => grant.client.id)
  const time = new Intl.DateTimeFormat('ru-RU', {
    timeZone: timezone,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <section className="mt-10">
      <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">Claude</h2>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Рассказываете день в чате, а Claude сам отмечает привычки, замеры, суммы и план.
      </p>

      <div className="mt-4 space-y-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
        {clientIds.length > 0 ? (
          <>
            <p className="text-sm text-slate-700 dark:text-slate-200">Подключён.</p>
            <ClaudeDisconnect clientIds={clientIds} />
          </>
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-slate-700 dark:text-slate-200">
              {grants.error ? 'Не удалось проверить подключение, обновите страницу.' : 'Не подключён.'} Адрес для Claude:
            </p>
            <code className="block w-full break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs text-slate-800 select-all dark:bg-slate-900 dark:text-slate-100">
              {origin}/api/mcp
            </code>
          </div>
        )}

        <div>
          <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">Записано из чата</h3>
          {log === null ? (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Список не загрузился, обновите страницу.</p>
          ) : log.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Пока ничего.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {log.map((row) => (
                <li key={row.id} className="text-sm text-slate-700 dark:text-slate-200">
                  <span className="mr-2 text-xs text-slate-500 dark:text-slate-400">
                    {time.format(new Date(row.createdAt))}
                  </span>
                  <span className={row.summary.startsWith('Сумма.') ? 'money' : undefined}>{row.summary}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
