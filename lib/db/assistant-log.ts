import { createClient } from '@/lib/supabase/server'

export type AssistantLogRow = { id: string; summary: string; createdAt: string }

/** Последние записи из чата, новые сверху. */
export async function listAssistantLog(limit = 20): Promise<AssistantLogRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('assistant_log')
    .select('id, summary, created_at')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw new Error(`Не удалось загрузить записи из чата: ${error.message}`)

  return data.map((row) => ({ id: row.id, summary: row.summary, createdAt: row.created_at }))
}

/**
 * Запись в журнал чата. Сами данные к этому моменту уже сохранены, поэтому
 * сбой журнала не превращается в ошибку: иначе Claude повторил бы запись.
 */
export async function addAssistantLog(userId: string, lines: readonly string[]): Promise<void> {
  if (lines.length === 0) return
  const supabase = await createClient()
  const { error } = await supabase
    .from('assistant_log')
    .insert(lines.map((line) => ({ user_id: userId, summary: line.slice(0, 500) })))
  if (error) console.error('assistant_log:', error.message)
}
