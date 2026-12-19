import { toMetric, toMetricValue } from '@/lib/db/mappers'
import { fetchAllPages } from '@/lib/db/paginate'
import { createClient } from '@/lib/supabase/server'
import type { Metric, MetricValue } from '@/lib/types/domain'

/** Чтение показателей. Фильтр по user_id делает RLS, как и в остальных модулях. */

export async function listMetrics(): Promise<Metric[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('metrics')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) throw new Error(`Не удалось загрузить показатели: ${error.message}`)

  return data.map(toMetric)
}

/** Значения начиная с даты, по возрастанию даты. */
export async function listMetricValuesFrom(fromDate: string): Promise<MetricValue[]> {
  const supabase = await createClient()
  const rows = await fetchAllPages(
    (from, to) =>
      supabase
        .from('metric_values')
        .select('*')
        .gte('date', fromDate)
        .order('date', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to),
    'Не удалось загрузить значения',
  )

  return rows.map(toMetricValue)
}

/** Все значения — для выгрузки. */
export async function listAllMetricValues(): Promise<MetricValue[]> {
  return listMetricValuesFrom('0001-01-01')
}

/** Значения одного показателя начиная с даты — для графика на главной. */
export async function listMetricValuesFor(metricId: string, fromDate: string): Promise<MetricValue[]> {
  const supabase = await createClient()
  const rows = await fetchAllPages(
    (from, to) =>
      supabase
        .from('metric_values')
        .select('*')
        .eq('metric_id', metricId)
        .gte('date', fromDate)
        .order('date', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to),
    'Не удалось загрузить значения',
  )

  return rows.map(toMetricValue)
}
