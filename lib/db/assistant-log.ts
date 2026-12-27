import { currentBearer } from '@/lib/supabase/bearer'
import { createClient } from '@/lib/supabase/server'

export type AssistantCall = {
  /** Номер вызова; у записей до миграции 21 его нет — отменить их нельзя. */
  callId: string | null
  lines: string[]
  createdAt: string
  state: 'undoable' | 'undone' | 'fixed'
}

/** Сколько строк журнала смотреть: одна просьба голосом — до десятка строк. */
const LOG_ROWS = 80

/**
 * Последние записи из чата, новые сверху. Строки одного вызова собраны вместе:
 * отменяется вызов целиком.
 */
export async function listAssistantCalls(limit = 20): Promise<AssistantCall[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('assistant_log')
    .select('id, summary, created_at, call_id')
    .order('created_at', { ascending: false })
    .limit(LOG_ROWS)
  if (error) throw new Error(`Не удалось загрузить записи из чата: ${error.message}`)

  const callIds = [...new Set(data.flatMap((row) => row.call_id ?? []))]
  const undone = new Map<string, boolean>()
  if (callIds.length > 0) {
    const changes = await supabase.from('assistant_changes').select('call_id, undone_at').in('call_id', callIds)
    if (changes.error) throw new Error(`Не удалось загрузить изменения: ${changes.error.message}`)
    for (const change of changes.data) undone.set(change.call_id, change.undone_at !== null)
  }

  const calls: AssistantCall[] = []
  const byId = new Map<string, AssistantCall>()
  for (const row of data) {
    const known = row.call_id ? byId.get(row.call_id) : undefined
    if (known) {
      known.lines.unshift(row.summary)
      continue
    }
    const isUndone = row.call_id ? undone.get(row.call_id) : undefined
    const call: AssistantCall = {
      callId: row.call_id,
      lines: [row.summary],
      createdAt: row.created_at,
      state: isUndone === undefined ? 'fixed' : isUndone ? 'undone' : 'undoable',
    }
    calls.push(call)
    if (row.call_id) byId.set(row.call_id, call)
  }
  return calls.slice(0, limit)
}

/**
 * Запись в журнал чата. Сами данные к этому моменту уже сохранены, поэтому
 * сбой журнала не превращается в ошибку: иначе Claude повторил бы запись.
 */
export async function addAssistantLog(userId: string, lines: readonly string[]): Promise<void> {
  if (lines.length === 0) return
  const callId = currentBearer()?.callId ?? null
  const supabase = await createClient()
  const { error } = await supabase
    .from('assistant_log')
    .insert(lines.map((line) => ({ user_id: userId, summary: line.slice(0, 500), call_id: callId })))
  if (error) console.error('assistant_log:', error.message)
}

/** Вернуть всё, что сделал один вызов. Текст ошибки понятен человеку. */
export async function undoAssistantCall(callId: string): Promise<{ ok: true; count: number } | { ok: false; message: string }> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('undo_assistant_call', { p_call_id: callId })
  return error ? { ok: false, message: error.message } : { ok: true, count: data }
}
