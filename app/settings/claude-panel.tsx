import { ClaudeDisconnect } from '@/app/settings/claude-disconnect'
import { ClaudeUndo } from '@/app/settings/claude-undo'
import { listAssistantCalls } from '@/lib/db/assistant-log'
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
    listAssistantCalls().catch(() => null),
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
      <h2 className="font-semibold text-ink">Claude</h2>
      <p className="mt-1 text-xs text-muted">
        Рассказываете день в чате, а Claude сам вносит его сюда, разбирает неделю и меняет настройки, если попросите.
      </p>

      <div className="card mt-4 space-y-4 p-4">
        {clientIds.length > 0 ? (
          <>
            <p className="text-sm text-ink-2">Подключён.</p>
            <ClaudeDisconnect clientIds={clientIds} />
          </>
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-ink-2">
              {grants.error ? 'Не удалось проверить подключение, обновите страницу.' : 'Не подключён.'} Адрес для Claude:
            </p>
            <code className="block w-full break-all rounded-xl bg-sunken px-3 py-2 font-mono text-xs text-ink select-all">
              {origin}/api/mcp
            </code>
          </div>
        )}

        <div>
          <h3 className="text-sm font-medium text-ink">Записано из чата</h3>
          {log === null ? (
            <p className="mt-2 text-xs text-muted">Список не загрузился, обновите страницу.</p>
          ) : log.length === 0 ? (
            <p className="mt-2 text-xs text-muted">Пока ничего.</p>
          ) : (
            <ul className="mt-1 divide-y divide-line">
              {log.map((call, index) => (
                <li key={call.callId ?? `old-${index}`} className="flex items-start gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted">{time.format(new Date(call.createdAt))}</p>
                    {call.lines.map((line, lineIndex) => (
                      <p
                        key={lineIndex}
                        className={`mt-0.5 text-sm break-words ${call.state === 'undone' ? 'text-muted line-through' : 'text-ink-2'}`}
                      >
                        <span className={/^(Сумма|Финансы)/.test(line) ? 'money' : undefined}>{line}</span>
                      </p>
                    ))}
                  </div>
                  {call.state === 'undoable' && call.callId ? <ClaudeUndo callId={call.callId} /> : null}
                  {call.state === 'undone' ? <span className="shrink-0 py-1.5 text-xs text-muted">Возвращено</span> : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
