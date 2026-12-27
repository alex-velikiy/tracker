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
    <main className="page">
      <Nav current="/overview" />

      <div className="mt-1 space-y-2">
        <Link href="/overview" className="text-xs text-muted underline underline-offset-2">
          ← Обзор
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Показатели и цели</h1>
        <p className="text-sm text-muted">
          Что замеряется: вес, калории, подписчики, доход. XP за показатели не
          начисляется — результат зависит не только от усилий, опыт дают действия
          в чек-листе.
        </p>
      </div>

      <section className="mt-6 space-y-3">
        {active.length === 0 ? (
          <p className="card px-4 py-8 text-center text-sm text-muted">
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
          <h2 className="text-sm font-medium text-muted">Архив</h2>
          <ul className="mt-3 space-y-2">
            {archived.map((metric) => (
              <li
                key={metric.id}
                className="card flex items-center justify-between gap-3 px-4 py-3"
              >
                <span className="text-sm text-muted">{metric.name}</span>
                <form action={restoreMetric}>
                  <input type="hidden" name="id" value={metric.id} />
                  <button
                    type="submit"
                    className="rounded-xl px-2 py-1 text-sm text-ink-2 transition-colors hover:bg-sunken"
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
