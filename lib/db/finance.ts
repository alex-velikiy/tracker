import { toFinanceAccount, toFinanceBalance, toFinanceFlow, toFinanceHolding } from '@/lib/db/mappers'
import { fetchAllPages } from '@/lib/db/paginate'
import { createClient } from '@/lib/supabase/server'
import type { FinanceAccount, FinanceBalance, FinanceFlow, FinanceHolding } from '@/lib/types/domain'

/** Чтение финансов. Фильтр по user_id делает RLS, как в остальных модулях. */

export async function listFinanceAccounts(): Promise<FinanceAccount[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('finance_accounts')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) throw new Error(`Не удалось загрузить места: ${error.message}`)
  return data.map(toFinanceAccount)
}

export async function listFinanceHoldings(): Promise<FinanceHolding[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('finance_holdings')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) throw new Error(`Не удалось загрузить активы: ${error.message}`)
  return data.map(toFinanceHolding)
}

/** Все снимки баланса: история по месяцам и запасные курсы считаются по ним. */
export async function listFinanceBalances(): Promise<FinanceBalance[]> {
  const supabase = await createClient()
  const rows = await fetchAllPages(
    (from, to) =>
      supabase
        .from('finance_balances')
        .select('*')
        .order('date', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to),
    'Не удалось загрузить балансы',
  )
  return rows.map(toFinanceBalance)
}

/** Доход и расход начиная с даты (включая архив — его отсеивает расчёт). */
export async function listFinanceFlows(fromDate?: string): Promise<FinanceFlow[]> {
  const supabase = await createClient()
  const rows = await fetchAllPages((from, to) => {
    let query = supabase.from('finance_flows').select('*')
    if (fromDate) query = query.gte('date', fromDate)
    return query.order('date', { ascending: true }).order('id', { ascending: true }).range(from, to)
  }, 'Не удалось загрузить доходы и расходы')
  return rows.map(toFinanceFlow)
}
