'use server'

import { revalidatePath } from 'next/cache'

import { validationFailed, type FormState } from '@/lib/actions/state'
import { currentDate, type IsoDate } from '@/lib/dates/day'
import { listFinanceAccounts, listFinanceBalances, listFinanceHoldings } from '@/lib/db/finance'
import { getUserSettings } from '@/lib/db/spheres'
import { fetchLiveRates } from '@/lib/finance/rates'
import { kztPerUsd, priceUsd, savedRates, type PriceBook } from '@/lib/finance/summary'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import {
  accountInputSchema,
  accountUpdateSchema,
  archiveSchema,
  flowInputSchema,
  holdingInputSchema,
  holdingUpdateSchema,
  parseAmount,
} from '@/lib/validation/finance'

/**
 * Мутации раздела «Финансы». Пишем только названия мест, тикеры и суммы;
 * курс в долларах и тенге фиксируется в момент ввода, чтобы история по
 * месяцам не зависела от сегодняшних цен.
 */

async function userToday(): Promise<IsoDate> {
  const settings = await getUserSettings()
  return currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)
}

function refresh() {
  revalidatePath('/finance')
  revalidatePath('/finance/crypto')
  revalidatePath('/finance/setup')
  revalidatePath('/finance/flows')
}

async function priceBook(assets: readonly string[]): Promise<PriceBook> {
  const [live, balances, holdings] = await Promise.all([
    fetchLiveRates(assets),
    listFinanceBalances(),
    listFinanceHoldings(),
  ])
  return { live, saved: savedRates(balances, holdings) }
}

// --- Места ---------------------------------------------------------------

export async function createAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = accountInputSchema.safeParse({ name: formData.get('name'), kind: formData.get('kind') })
  if (!parsed.success) return validationFailed(parsed.error)

  const user = await requireUser()
  const supabase = await createClient()
  const existing = await listFinanceAccounts()
  const { error } = await supabase.from('finance_accounts').insert({
    user_id: user.id,
    name: parsed.data.name,
    kind: parsed.data.kind,
    sort_order: existing.length,
  })
  if (error) return { status: 'error', message: `Место не добавилось: ${error.message}` }

  refresh()
  return { status: 'success' }
}

export async function updateAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = accountUpdateSchema.safeParse({
    id: formData.get('id'),
    name: formData.get('name'),
    kind: formData.get('kind'),
  })
  if (!parsed.success) return validationFailed(parsed.error)

  await requireUser()
  const supabase = await createClient()
  const { error } = await supabase
    .from('finance_accounts')
    .update({ name: parsed.data.name, kind: parsed.data.kind })
    .eq('id', parsed.data.id)
  if (error) return { status: 'error', message: `Не сохранилось: ${error.message}` }

  refresh()
  return { status: 'success' }
}

export async function setAccountArchived(formData: FormData): Promise<void> {
  const parsed = archiveSchema.safeParse({ id: formData.get('id') })
  if (!parsed.success) return
  const archived = formData.get('archived') === 'true'

  await requireUser()
  const supabase = await createClient()
  await supabase
    .from('finance_accounts')
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq('id', parsed.data.id)
  refresh()
}

// --- Валюты и монеты в месте ----------------------------------------------

export async function createHolding(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = holdingInputSchema.safeParse({
    accountId: formData.get('accountId'),
    asset: formData.get('asset'),
    label: formData.get('label'),
    inWork: formData.get('inWork'),
    manualPriceUsd: formData.get('manualPriceUsd'),
  })
  if (!parsed.success) return validationFailed(parsed.error)

  const user = await requireUser()
  const supabase = await createClient()
  const existing = await listFinanceHoldings()
  const { data, error } = await supabase
    .from('finance_holdings')
    .insert({
      user_id: user.id,
      account_id: parsed.data.accountId,
      asset: parsed.data.asset,
      label: parsed.data.label ?? null,
      in_work: parsed.data.inWork,
      manual_price_usd: parsed.data.manualPriceUsd ?? null,
      sort_order: existing.filter((holding) => holding.accountId === parsed.data.accountId).length,
    })
    .select('id')
    .single()
  if (error) return { status: 'error', message: `Не добавилось: ${error.message}` }

  // Сумму можно ввести сразу — тогда не надо идти на главную страницу финансов.
  const amount = parseAmount(formData.get('amount'))
  if (amount === 'invalid') {
    refresh()
    return { status: 'error', message: 'Актив добавлен, но сумма не похожа на число — впиши её на странице «Финансы»' }
  }
  if (amount !== undefined) {
    const result = await writeBalances(user.id, [{ holdingId: data.id, asset: parsed.data.asset, manualPriceUsd: parsed.data.manualPriceUsd ?? null, amount }])
    if (result) {
      refresh()
      return { status: 'error', message: `Актив добавлен, сумма нет: ${result}` }
    }
  }

  refresh()
  return { status: 'success' }
}

export async function updateHolding(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = holdingUpdateSchema.safeParse({
    id: formData.get('id'),
    asset: formData.get('asset'),
    label: formData.get('label'),
    inWork: formData.get('inWork'),
    manualPriceUsd: formData.get('manualPriceUsd'),
  })
  if (!parsed.success) return validationFailed(parsed.error)

  await requireUser()
  const supabase = await createClient()
  const { error } = await supabase
    .from('finance_holdings')
    .update({
      asset: parsed.data.asset,
      label: parsed.data.label ?? null,
      in_work: parsed.data.inWork,
      manual_price_usd: parsed.data.manualPriceUsd ?? null,
    })
    .eq('id', parsed.data.id)
  if (error) return { status: 'error', message: `Не сохранилось: ${error.message}` }

  refresh()
  return { status: 'success' }
}

export async function setHoldingArchived(formData: FormData): Promise<void> {
  const parsed = archiveSchema.safeParse({ id: formData.get('id') })
  if (!parsed.success) return
  const archived = formData.get('archived') === 'true'

  await requireUser()
  const supabase = await createClient()
  await supabase
    .from('finance_holdings')
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq('id', parsed.data.id)
  refresh()
}

// --- Суммы ---------------------------------------------------------------

type BalanceWrite = { holdingId: string; asset: string; manualPriceUsd: number | null; amount: number }

/** Пишет снимки за сегодня с курсом на сейчас. Возвращает текст ошибки или null. */
async function writeBalances(userId: string, writes: readonly BalanceWrite[]): Promise<string | null> {
  if (writes.length === 0) return null
  const today = await userToday()
  const book = await priceBook(writes.map((write) => write.asset))
  const kzt = kztPerUsd(book).rate

  const rows = writes.map((write) => {
    const { price } = priceUsd({ asset: write.asset, manualPriceUsd: write.manualPriceUsd }, book)
    return {
      user_id: userId,
      holding_id: write.holdingId,
      date: today,
      amount: write.amount,
      usd_value: price === null ? null : Math.round(write.amount * price * 100) / 100,
      usd_kzt: kzt,
    }
  })

  const supabase = await createClient()
  const { error } = await supabase.from('finance_balances').upsert(rows, { onConflict: 'holding_id,date' })
  return error ? error.message : null
}

/**
 * «Сохранить всё»: каждое заполненное поле — снимок за сегодня. Пустое поле
 * пропускаем, ноль сохраняем (деньги ушли). Даже неизменённые суммы
 * записываются заново: так у месяца появляется точка по текущему курсу.
 */
export async function saveBalances(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser()
  const [accounts, holdings] = await Promise.all([listFinanceAccounts(), listFinanceHoldings()])
  const activeAccounts = new Set(accounts.filter((account) => account.archivedAt === null).map((account) => account.id))

  const writes: BalanceWrite[] = []
  const fieldErrors: Record<string, string> = {}
  for (const holding of holdings) {
    if (holding.archivedAt !== null || !activeAccounts.has(holding.accountId)) continue
    const field = `amount:${holding.id}`
    const amount = parseAmount(formData.get(field))
    if (amount === undefined) continue
    if (amount === 'invalid' || amount >= 1e15) {
      fieldErrors[field] = 'Нужно число, например 1 250 000 или 0,05'
      continue
    }
    writes.push({ holdingId: holding.id, asset: holding.asset, manualPriceUsd: holding.manualPriceUsd, amount })
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { status: 'error', message: 'Проверь подсвеченные суммы — ничего не сохранено', fieldErrors }
  }
  if (writes.length === 0) return { status: 'error', message: 'Нет ни одной суммы для сохранения' }

  const error = await writeBalances(user.id, writes)
  if (error) return { status: 'error', message: `Не сохранилось: ${error}` }

  refresh()
  return { status: 'success', message: `Сохранено: ${writes.length}` }
}

// --- Доход и расход --------------------------------------------------------

export async function addFlow(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = flowInputSchema.safeParse({
    date: formData.get('date'),
    kind: formData.get('kind'),
    category: formData.get('category'),
    amount: formData.get('amount'),
    currency: formData.get('currency'),
  })
  if (!parsed.success) return validationFailed(parsed.error)

  const today = await userToday()
  if (parsed.data.date > today) {
    return { status: 'error', message: 'Дата в будущем', fieldErrors: { date: 'Не позже сегодня' } }
  }

  const user = await requireUser()
  const book = await priceBook([parsed.data.currency])
  const { price } = priceUsd({ asset: parsed.data.currency, manualPriceUsd: null }, book)
  const kzt = kztPerUsd(book).rate
  const usd =
    parsed.data.currency === 'KZT'
      ? kzt === null
        ? null
        : parsed.data.amount / kzt
      : price === null
        ? null
        : parsed.data.amount * price

  const supabase = await createClient()
  const { error } = await supabase.from('finance_flows').insert({
    user_id: user.id,
    date: parsed.data.date,
    kind: parsed.data.kind,
    category: parsed.data.category,
    amount: parsed.data.amount,
    currency: parsed.data.currency,
    usd_value: usd === null ? null : Math.round(usd * 100) / 100,
    usd_kzt: kzt,
  })
  if (error) return { status: 'error', message: `Не сохранилось: ${error.message}` }

  refresh()
  return { status: 'success' }
}

export async function archiveFlow(formData: FormData): Promise<void> {
  const parsed = archiveSchema.safeParse({ id: formData.get('id') })
  if (!parsed.success) return

  await requireUser()
  const supabase = await createClient()
  await supabase.from('finance_flows').update({ archived_at: new Date().toISOString() }).eq('id', parsed.data.id)
  refresh()
}
