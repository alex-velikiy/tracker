import type { Metadata } from 'next'
import Link from 'next/link'

import { restoreMetric } from '@/app/overview/actions'
import { HealthPanel } from '@/app/overview/metrics/health-panel'
import { AddMetric, MetricRow } from '@/app/overview/metrics/metric-row'
import { WhoopPanel } from '@/app/overview/metrics/whoop-panel'
import { Nav } from '@/components/nav'
import { getHealthStatus } from '@/lib/db/health'
import { listMetrics } from '@/lib/db/metrics'
import { getUserSettings } from '@/lib/db/spheres'
import { getWhoopStatus } from '@/lib/db/whoop'
import { getSiteOrigin } from '@/lib/site-url'
import { requireUser } from '@/lib/supabase/auth'
import { whoopConfig } from '@/lib/whoop/config'

export const metadata: Metadata = {
  title: 'Показатели — Tracker',
}

export default async function MetricsPage({
  searchParams,
}: {
  searchParams: Promise<{ whoop?: string }>
}) {
  await requireUser()
  const { whoop: whoopResult } = await searchParams

  const configured = whoopConfig() !== null
  const [metrics, settings, whoopStatus, healthStatus, origin] = await Promise.all([
    listMetrics(),
    getUserSettings(),
    configured ? getWhoopStatus() : Promise.resolve(null),
    getHealthStatus(),
    getSiteOrigin(),
  ])
  const active = metrics.filter((metric) => metric.archivedAt === null)
  const archived = metrics.filter((metric) => metric.archivedAt !== null)

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/overview" />

      <div className="mt-8 space-y-2">
        <Link href="/overview" className="text-xs text-slate-500 underline underline-offset-2 dark:text-slate-400">
          ← Обзор
        </Link>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">Показатели и цели</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Что замеряется: вес, калории, подписчики, доход. XP за показатели не
          начисляется — результат зависит не только от усилий, опыт дают действия
          в чек-листе.
        </p>
      </div>

      <section className="mt-6 space-y-3">
        {active.length === 0 ? (
          <p className="rounded-xl border border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Показателей пока нет. Например: «Вес, кг» с целью и сроком или
            «Калории, ккал» с дневной нормой.
          </p>
        ) : (
          <ul className="space-y-3">
            {active.map((metric) => (
              <MetricRow key={metric.id} metric={metric} />
            ))}
          </ul>
        )}

        <AddMetric />
      </section>

      <WhoopPanel
        configured={configured}
        status={whoopStatus}
        result={whoopResult}
        timezone={settings?.timezone ?? 'UTC'}
      />

      <HealthPanel status={healthStatus} origin={origin} timezone={settings?.timezone ?? 'UTC'} />

      {archived.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">Архив</h2>
          <ul className="mt-3 space-y-2">
            {archived.map((metric) => (
              <li
                key={metric.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-800"
              >
                <span className="text-sm text-slate-500 dark:text-slate-400">{metric.name}</span>
                <form action={restoreMetric}>
                  <input type="hidden" name="id" value={metric.id} />
                  <button
                    type="submit"
                    className="rounded-lg px-2 py-1 text-sm text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Вернуть
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  )
}
