import { z } from 'zod'

import type { FormState } from '@/lib/actions/state'
import { currentDate, type IsoDate } from '@/lib/dates/day'
import { addAssistantLog } from '@/lib/db/assistant-log'
import { getUserSettings, listSpheres } from '@/lib/db/spheres'
import { listTasks } from '@/lib/db/tasks'
import { looksLikeSecret, SECRET_MESSAGE } from '@/lib/finance/guard'
import { ToolError } from '@/lib/mcp/protocol'
import { requireUser } from '@/lib/supabase/auth'
import type { Task } from '@/lib/types/domain'

/** Общее для инструментов Claude: права, даты, формы, журнал. */

export const READ = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
export const WRITE = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false }
export const APPEND = { ...WRITE, idempotentHint: false }
export const REPLACE = { ...WRITE, destructiveHint: true }

export const idField = z.uuid().describe('id из ответов трекера')
export const dateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Дата в виде ГГГГ-ММ-ДД')
  .refine((value) => {
    const time = Date.parse(`${value}T00:00:00Z`)
    return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value)
  }, 'Такой даты нет')

export async function userToday(): Promise<IsoDate> {
  const settings = await getUserSettings()
  return currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)
}

export type FieldValue = string | number | boolean | null | undefined

/** Пустое поле формы на сайте — «не задано», поэтому null уходит пустой строкой. */
export function form(fields: Record<string, FieldValue>): FormData {
  const data = new FormData()
  for (const [key, value] of Object.entries(fields)) data.set(key, value === null || value === undefined ? '' : String(value))
  return data
}

export function stateError(state: FormState): string | null {
  if (state.status !== 'error') return null
  const fields = Object.values(state.fieldErrors ?? {})
  return fields.length > 0 ? `${state.message} (${fields.join('; ')})` : state.message
}

export async function log(lines: readonly string[]): Promise<void> {
  const user = await requireUser()
  await addAssistantLog(user.id, lines)
}

/** Один пункт дважды в одном вызове — почти наверняка ошибка разбора речи. */
export function assertUnique(ids: readonly string[]): void {
  if (new Set(ids).size !== ids.length) throw new ToolError('Один и тот же id указан дважды. Ничего не записано.')
}

/** Живые события живых сфер — то же, что на главной сайта. */
export async function activeTasks(): Promise<Task[]> {
  const [spheres, tasks] = await Promise.all([listSpheres(), listTasks()])
  const live = new Set(spheres.filter((sphere) => sphere.archivedAt === null).map((sphere) => sphere.id))
  return tasks.filter((task) => task.archivedAt === null && live.has(task.sphereId))
}

/** Номера карт и ключи не пишем никуда, не только в финансы. */
function assertNoSecrets(item: object, isSecret: (text: string) => boolean): void {
  for (const [key, value] of Object.entries(item)) {
    if (typeof value === 'string' && !/id$/i.test(key) && isSecret(value)) throw new ToolError(SECRET_MESSAGE)
  }
}

export type Saved = { line: string; id?: string }

/**
 * Список правок по одной: понятная ошибка в одной не отменяет остальные, но
 * видна в ответе. Если не прошла ни одна — это ошибка всего вызова.
 */
export async function saveEach<T extends object>(
  items: readonly T[],
  save: (item: T) => Promise<Saved>,
  isSecret: (text: string) => boolean = looksLikeSecret,
): Promise<{ saved: { text: string; id?: string }[]; failed?: string[] }> {
  assertUnique(items.flatMap((item) => ('id' in item && typeof item.id === 'string' ? [item.id] : [])))
  const saved: { text: string; id?: string }[] = []
  const failed: string[] = []
  for (const item of items) {
    try {
      assertNoSecrets(item, isSecret)
      const result = await save(item)
      await log([result.line])
      saved.push({ text: result.line, id: result.id })
    } catch (error) {
      if (!(error instanceof ToolError)) throw error
      failed.push(error.message)
    }
  }
  if (saved.length === 0) throw new ToolError(`Ничего не записано: ${failed.join('; ')}`)
  return failed.length > 0 ? { saved, failed } : { saved }
}

/** id появившейся строки: действия сайта его не возвращают. */
export function createdId(before: readonly { id: string }[], after: readonly { id: string }[]): string {
  const known = new Set(before.map((row) => row.id))
  const created = after.find((row) => !known.has(row.id))
  if (!created) throw new ToolError('Не сохранилось, попробуй ещё раз')
  return created.id
}

export function throwIfFailed(state: FormState, name: string): void {
  const error = stateError(state)
  if (error) throw new ToolError(`«${name}»: ${error}`)
}
