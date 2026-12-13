'use server'

import { revalidatePath } from 'next/cache'

import { validationFailed, type FormState } from '@/lib/actions/state'
import { currentDate, type IsoDate } from '@/lib/dates/day'
import { listBooks } from '@/lib/db/books'
import { listMetrics } from '@/lib/db/metrics'
import { getUserSettings } from '@/lib/db/spheres'
import { applyPageUpdate, applyStatusChange } from '@/lib/metrics/books'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import {
  bookInputSchema,
  bookPageSchema,
  bookStatusChangeSchema,
  bookUpdateSchema,
} from '@/lib/validation/books'
import {
  metricIdSchema,
  metricInputSchema,
  optionalDecimalField,
  QUICK_ENTRY_PREFIX,
  quickEntryDateSchema,
} from '@/lib/validation/metrics'
import { revokeWhoopAccess } from '@/lib/whoop/api'
import { syncWhoop } from '@/lib/whoop/sync'

function refresh() {
  revalidatePath('/overview')
  revalidatePath('/overview/metrics')
  revalidatePath('/overview/books')
}

/** «Сегодня» в таймзоне пользователя, с тем же часом смены дня, что у трекера. */
async function userToday(): Promise<IsoDate> {
  const settings = await getUserSettings()
  return currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)
}

// --- Быстрый ввод ------------------------------------------------------------

/**
 * Сохраняет значения за день одним нажатием. Пустые поля пропускаются — это
 * «не мерил», а не ноль. Повторный ввод за тот же день заменяет значение.
 */
export async function saveQuickEntry(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const date = quickEntryDateSchema.safeParse(formData.get('date'))
  if (!date.success) return { status: 'error', message: 'Проверьте дату' }

  const today = await userToday()
  if (date.data > today) {
    return { status: 'error', message: 'Будущий день заполнить нельзя' }
  }

  const user = await requireUser()
  const metricIds = new Set(
    (await listMetrics())
      .filter((metric) => metric.archivedAt === null)
      .map((metric) => metric.id),
  )

  const rows: { user_id: string; metric_id: string; date: string; value: number }[] = []
  const fieldErrors: Record<string, string> = {}

  for (const [key, raw] of formData.entries()) {
    if (!key.startsWith(QUICK_ENTRY_PREFIX)) continue
    const metricId = key.slice(QUICK_ENTRY_PREFIX.length)
    if (!metricIds.has(metricId)) continue

    const parsed = optionalDecimalField.safeParse(raw)
    if (!parsed.success) {
      fieldErrors[key] = parsed.error.issues[0]?.message ?? 'Нужно число'
      continue
    }
    if (parsed.data === undefined) continue

    rows.push({ user_id: user.id, metric_id: metricId, date: date.data, value: parsed.data })
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { status: 'error', message: 'Где-то не число — проверьте поля', fieldErrors }
  }
  if (rows.length === 0) {
    return { status: 'error', message: 'Заполните хотя бы одно поле' }
  }

  const supabase = await createClient()
  const { error } = await supabase
    .from('metric_values')
    .upsert(rows, { onConflict: 'metric_id,date' })

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}

// --- Показатели ---------------------------------------------------------------

function readMetricForm(formData: FormData) {
  return {
    name: formData.get('name'),
    unit: formData.get('unit') ?? '',
    color: formData.get('color'),
    startValue: formData.get('startValue'),
    startDate: formData.get('startDate'),
    targetValue: formData.get('targetValue'),
    targetDate: formData.get('targetDate'),
    higherIsBetter: formData.get('higherIsBetter'),
    quickEntry: formData.get('quickEntry'),
  }
}

function metricColumns(data: ReturnType<typeof metricInputSchema.parse>) {
  return {
    name: data.name,
    unit: data.unit,
    color: data.color,
    start_value: data.startValue ?? null,
    start_date: data.startDate ?? null,
    target_value: data.targetValue ?? null,
    target_date: data.targetDate ?? null,
    higher_is_better: data.higherIsBetter,
    quick_entry: data.quickEntry,
  }
}

export async function createMetric(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = metricInputSchema.safeParse(readMetricForm(formData))
  if (!parsed.success) return validationFailed(parsed.error)

  const user = await requireUser()
  const metrics = await listMetrics()
  const sortOrder = metrics.reduce((max, metric) => Math.max(max, metric.sortOrder), -1) + 1

  const supabase = await createClient()
  const { error } = await supabase.from('metrics').insert({
    user_id: user.id,
    sort_order: sortOrder,
    ...metricColumns(parsed.data),
  })

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}

export async function updateMetric(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = metricIdSchema.safeParse({ id: formData.get('id') })
  if (!id.success) return { status: 'error', message: 'Показатель не найден' }

  const parsed = metricInputSchema.safeParse(readMetricForm(formData))
  if (!parsed.success) return validationFailed(parsed.error)

  const supabase = await createClient()
  const { error } = await supabase
    .from('metrics')
    .update(metricColumns(parsed.data))
    .eq('id', id.data.id)

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}

/** Архив, а не удаление: замеры остаются (CLAUDE.md, раздел 7). */
export async function archiveMetric(formData: FormData): Promise<void> {
  const parsed = metricIdSchema.safeParse({ id: formData.get('id') })
  if (!parsed.success) return

  const supabase = await createClient()
  await supabase
    .from('metrics')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', parsed.data.id)

  refresh()
}

export async function restoreMetric(formData: FormData): Promise<void> {
  const parsed = metricIdSchema.safeParse({ id: formData.get('id') })
  if (!parsed.success) return

  const supabase = await createClient()
  await supabase.from('metrics').update({ archived_at: null }).eq('id', parsed.data.id)

  refresh()
}

// --- Книги --------------------------------------------------------------------

function readBookForm(formData: FormData) {
  return {
    title: formData.get('title'),
    author: formData.get('author'),
    totalPages: formData.get('totalPages'),
    status: formData.get('status'),
  }
}

export async function createBook(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = bookInputSchema.safeParse(readBookForm(formData))
  if (!parsed.success) return validationFailed(parsed.error)

  const user = await requireUser()
  const today = await userToday()
  const dates = applyStatusChange(
    { startedOn: null, finishedOn: null, totalPages: parsed.data.totalPages ?? null, currentPage: 0 },
    parsed.data.status,
    today,
  )

  const supabase = await createClient()
  const { error } = await supabase.from('books').insert({
    user_id: user.id,
    title: parsed.data.title,
    author: parsed.data.author ?? null,
    total_pages: parsed.data.totalPages ?? null,
    status: dates.status,
    current_page: dates.currentPage,
    started_on: dates.startedOn,
    finished_on: dates.finishedOn,
  })

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}

async function findBook(id: string) {
  return (await listBooks()).find((book) => book.id === id) ?? null
}

export async function updateBook(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = bookUpdateSchema.safeParse({ ...readBookForm(formData), id: formData.get('id') })
  if (!parsed.success) return validationFailed(parsed.error)

  const book = await findBook(parsed.data.id)
  if (!book) return { status: 'error', message: 'Книга не найдена' }

  const totalPages = parsed.data.totalPages ?? null
  const dates =
    parsed.data.status === book.status
      ? { status: book.status, startedOn: book.startedOn, finishedOn: book.finishedOn, currentPage: book.currentPage }
      : applyStatusChange({ ...book, totalPages }, parsed.data.status, await userToday())

  const supabase = await createClient()
  const { error } = await supabase
    .from('books')
    .update({
      title: parsed.data.title,
      author: parsed.data.author ?? null,
      total_pages: totalPages,
      status: dates.status,
      started_on: dates.startedOn,
      finished_on: dates.finishedOn,
      current_page: totalPages !== null ? Math.min(dates.currentPage, totalPages) : dates.currentPage,
    })
    .eq('id', parsed.data.id)

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}

/** Страница, на которой остановился. Дошёл до конца — книга прочитана. */
export async function updateBookPage(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = bookPageSchema.safeParse({ id: formData.get('id'), page: formData.get('page') })
  if (!parsed.success) return validationFailed(parsed.error)

  const book = await findBook(parsed.data.id)
  if (!book) return { status: 'error', message: 'Книга не найдена' }

  const next = applyPageUpdate(book, parsed.data.page, await userToday())

  const supabase = await createClient()
  const { error } = await supabase
    .from('books')
    .update({
      current_page: next.currentPage,
      status: next.status,
      started_on: next.startedOn,
      finished_on: next.finishedOn,
    })
    .eq('id', parsed.data.id)

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}

export async function setBookStatus(formData: FormData): Promise<void> {
  const parsed = bookStatusChangeSchema.safeParse({
    id: formData.get('id'),
    status: formData.get('status'),
  })
  if (!parsed.success) return

  const book = await findBook(parsed.data.id)
  if (!book) return

  const next = applyStatusChange(book, parsed.data.status, await userToday())

  const supabase = await createClient()
  await supabase
    .from('books')
    .update({
      status: next.status,
      started_on: next.startedOn,
      finished_on: next.finishedOn,
      current_page: next.currentPage,
    })
    .eq('id', parsed.data.id)

  refresh()
}

// --- WHOOP --------------------------------------------------------------------

/** Ручная синхронизация с WHOOP по кнопке «Обновить сейчас». */
export async function syncWhoopNow(): Promise<void> {
  const user = await requireUser()
  const settings = await getUserSettings()
  const supabase = await createClient()
  await syncWhoop(supabase, user.id, settings?.timezone ?? 'UTC')
  refresh()
}

/**
 * Отключение: отзываем доступ в WHOOP, стираем токены. Строка и уже
 * загруженные значения остаются — данные не удаляются (CLAUDE.md, раздел 7).
 */
export async function disconnectWhoop(): Promise<void> {
  const user = await requireUser()
  const supabase = await createClient()

  const { data } = await supabase
    .from('whoop_connections')
    .select('access_token')
    .maybeSingle()
  if (data?.access_token) {
    try {
      await revokeWhoopAccess(data.access_token)
    } catch {
      // Токен мог уже истечь. Стереть его у себя всё равно нужно.
    }
  }

  await supabase
    .from('whoop_connections')
    .update({
      access_token: '',
      refresh_token: '',
      disconnected_at: new Date().toISOString(),
      last_error: null,
    })
    .eq('user_id', user.id)

  refresh()
}
