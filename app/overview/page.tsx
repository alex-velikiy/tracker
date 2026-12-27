import type { Metadata } from 'next'
import Link from 'next/link'

import { MetricCard } from '@/app/overview/metric-card'
import { QuickEntry, type QuickEntryMetric } from '@/app/overview/quick-entry'
import { ReadingRow } from '@/app/overview/reading-row'
import { Icon } from '@/components/icons'
import { Nav } from '@/components/nav'
import { SphereBar } from '@/components/sphere-bar'
import { addDaysToDate, currentDate } from '@/lib/dates/day'
import { listBooks } from '@/lib/db/books'
import { getActiveSeason, listEntriesFrom } from '@/lib/db/entries'
import { listMetrics, listMetricValuesFrom } from '@/lib/db/metrics'
import { getUserSettings, listSpheres, splitByArchived } from '@/lib/db/spheres'
import { listTasks } from '@/lib/db/tasks'
import { bookProgress, booksFinishedInYear } from '@/lib/metrics/books'
import { latestOnOrBefore, type DatedValue } from '@/lib/metrics/summary'
import { dayStatusByTask, isMarked, xpForDate } from '@/lib/scoring/day'
import { currentStreak, statusByTaskAndDate } from '@/lib/scoring/streak'
import { xpBySphere } from '@/lib/scoring/xp'
import { getWhoopStatus } from '@/lib/db/whoop'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import { whoopConfig } from '@/lib/whoop/config'
import { syncWhoop } from '@/lib/whoop/sync'
import { syncIsStale } from '@/lib/whoop/transform'

export const metadata: Metadata = {
  title: 'Обзор — Tracker',
}

/** Глубина истории для показателей: хватает и на график, и на «месяц назад». */
const METRICS_WINDOW_DAYS = 400
/** Окно для серий — как на дашборде. */
const STREAK_WINDOW_DAYS = 200
/** Сколько ждать WHOOP при открытии обзора. */
const WHOOP_SYNC_TIMEOUT_MS = 6000

const sectionTitle = 'font-semibold text-ink'
const linkClass = 'text-xs text-muted underline underline-offset-2'

/**
 * Обзор — всё по целям на одном экране: быстрый ввод замеров, показатели с
 * планом, книги и сводка трекера.
 *
 * Только чтение журнала: закрытие дня здесь не запускается, этим занимается
 * дашборд. Показатели XP не дают и журнал не трогают (CLAUDE.md, раздел 7).
 */
export default async function OverviewPage() {
  const user = await requireUser()

  const settings = await getUserSettings()
  const timezone = settings?.timezone ?? 'UTC'
  const now = new Date()
  const today = currentDate(now, timezone, settings?.dayCutoffHour ?? 4)

  // WHOOP подтягивается при открытии обзора, если с прошлого раза прошло
  // больше трёх часов. Не дольше нескольких секунд: обзор важнее свежести сна.
  const whoop = whoopConfig() ? await getWhoopStatus() : null
  if (whoop?.connected && syncIsStale(whoop.lastSyncedAt, now)) {
    const supabase = await createClient()
    await Promise.race([
      syncWhoop(supabase, user.id, timezone, now),
      new Promise((resolve) => setTimeout(resolve, WHOOP_SYNC_TIMEOUT_MS)),
    ])
  }

  const [metrics, values, books, spheres, tasks, season] = await Promise.all([
    listMetrics(),
    listMetricValuesFrom(addDaysToDate(today, -METRICS_WINDOW_DAYS)),
    listBooks(),
    listSpheres(),
    listTasks(),
    getActiveSeason(),
  ])

  // Как на дашборде: XP — с начала сезона, серии — по окну шире сезона.
  const streakWindowStart = addDaysToDate(today, -STREAK_WINDOW_DAYS)
  const windowStart =
    season && season.startDate < streakWindowStart ? season.startDate : streakWindowStart
  const entries = season ? await listEntriesFrom(windowStart) : []
  const seasonEntries = entries.filter((entry) => entry.seasonId === season?.id)

  const activeMetrics = metrics.filter((metric) => metric.archivedAt === null)
  const valuesByMetric = new Map<string, DatedValue[]>()
  for (const item of values) {
    const list = valuesByMetric.get(item.metricId) ?? []
    list.push({ date: item.date, value: item.value })
    valuesByMetric.set(item.metricId, list)
  }

  const quickMetrics: QuickEntryMetric[] = activeMetrics
    // Значения из WHOOP приходят сами, вводить их руками незачем.
    .filter((metric) => metric.quickEntry && metric.source === null)
    .map((metric) => {
      const list = valuesByMetric.get(metric.id) ?? []
      return {
        id: metric.id,
        name: metric.name,
        unit: metric.unit,
        todayValue: list.find((item) => item.date === today)?.value ?? null,
        lastValue: latestOnOrBefore(list, today)?.value ?? null,
      }
    })

  const reading = books.filter((book) => book.status === 'reading')
  const year = Number(today.slice(0, 4))
  const finishedThisYear = booksFinishedInYear(books, year)
  const plannedCount = books.filter((book) => book.status === 'planned').length

  const { active: activeSpheres } = splitByArchived(spheres)
  const activeSphereIds = new Set(activeSpheres.map((sphere) => sphere.id))
  const dailyTasks = tasks.filter(
    (task) => task.archivedAt === null && task.kind === 'daily' && activeSphereIds.has(task.sphereId),
  )
  const totals = xpBySphere(seasonEntries)
  const statuses = dayStatusByTask(entries, today)
  const markedCount = dailyTasks.filter((task) => isMarked(statuses.get(task.id))).length
  const todayXp = xpForDate(seasonEntries, today)
  const dayStatuses = statusByTaskAndDate(entries)
  const bestStreak = dailyTasks
    .map((task) => ({
      task,
      streak: currentStreak({ statuses: dayStatuses, taskId: task.id, today, createdDate: task.createdDate }),
    }))
    .sort((a, b) => b.streak - a.streak)[0]

  return (
    <main className="page page-wide">
      <Nav current="/overview" />

      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Обзор</h1>
        <Link href="/overview/metrics" className={linkClass}>
          Настроить показатели
        </Link>
      </div>

      {activeMetrics.length === 0 ? (
        <p className="card mt-5 px-4 py-8 text-center text-sm text-muted">
          Показателей пока нет.{' '}
          <Link href="/overview/metrics" className="font-medium text-accent underline underline-offset-2">
            Заведи первый
          </Link>
          , например вес с целью к сроку или калории с дневной нормой.
        </p>
      ) : (
        <ul className="mt-5 grid gap-4 lg:grid-cols-2 lg:items-start">
          {activeMetrics.map((metric) => (
            <MetricCard key={metric.id} metric={metric} values={valuesByMetric.get(metric.id) ?? []} today={today} />
          ))}
        </ul>
      )}

      {quickMetrics.length > 0 ? (
        <details className="card mt-4 group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
            Внести замеры
            <Icon name="arrow" className="size-5 text-faint transition-transform group-open:rotate-90" />
          </summary>
          <div className="px-4 pb-4">
            <QuickEntry metrics={quickMetrics} today={today} />
          </div>
        </details>
      ) : null}

      <section className="mt-8">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className={sectionTitle}>Книги</h2>
          <Link href="/overview/books" className={linkClass}>
            Все книги
          </Link>
        </div>
        <p className="mt-1 text-xs text-muted">
          Прочитано в {year}: {finishedThisYear}
          {plannedCount > 0 ? ` · в планах: ${plannedCount}` : ''}
        </p>

        {reading.length === 0 ? (
          <p className="card mt-3 px-4 py-6 text-center text-sm text-muted">
            Сейчас ничего не читается.{' '}
            <Link href="/overview/books" className="underline underline-offset-2">
              Добавить книгу
            </Link>
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {reading.map((book) => (
              <ReadingRow key={book.id} book={book} progress={bookProgress(book)} />
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className={sectionTitle}>Привычки и опыт</h2>
          <Link href="/" className={linkClass}>
            Чек-лист
          </Link>
        </div>
        <p className="mt-1 text-xs text-muted">
          {dailyTasks.length > 0 ? `Сегодня отмечено ${markedCount} из ${dailyTasks.length}` : 'Ежедневных событий нет'}
          {` · ${todayXp > 0 ? '+' : ''}${todayXp} XP`}
          {bestStreak && bestStreak.streak > 1
            ? ` · лучшая серия: «${bestStreak.task.title}», ${bestStreak.streak} дн.`
            : ''}
        </p>

        {activeSpheres.length > 0 ? (
          <ul className="mt-3 space-y-3">
            {activeSpheres.map((sphere) => (
              <SphereBar key={sphere.id} sphere={sphere} rawXp={totals.get(sphere.id) ?? 0} />
            ))}
          </ul>
        ) : null}
      </section>
    </main>
  )
}
