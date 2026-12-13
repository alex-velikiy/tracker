import type { Metadata } from 'next'
import Link from 'next/link'

import { MetricCard } from '@/app/overview/metric-card'
import { QuickEntry, type QuickEntryMetric } from '@/app/overview/quick-entry'
import { ReadingRow } from '@/app/overview/reading-row'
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
import { requireUser } from '@/lib/supabase/auth'

export const metadata: Metadata = {
  title: 'Обзор — Tracker',
}

/** Глубина истории для показателей: хватает и на график, и на «месяц назад». */
const METRICS_WINDOW_DAYS = 400
/** Окно для серий — как на дашборде. */
const STREAK_WINDOW_DAYS = 200

const sectionTitle = 'text-sm font-medium text-slate-900 dark:text-slate-100'
const linkClass = 'text-xs text-slate-500 underline underline-offset-2 dark:text-slate-400'

/**
 * Обзор — всё по целям на одном экране: быстрый ввод замеров, показатели с
 * планом, книги и сводка трекера.
 *
 * Только чтение журнала: закрытие дня здесь не запускается, этим занимается
 * дашборд. Показатели XP не дают и журнал не трогают (CLAUDE.md, раздел 7).
 */
export default async function OverviewPage() {
  await requireUser()

  const settings = await getUserSettings()
  const today = currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)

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
    .filter((metric) => metric.quickEntry)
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
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/overview" />

      <section className="mt-6">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className={sectionTitle}>Быстрый ввод</h2>
          <Link href="/overview/metrics" className={linkClass}>
            Показатели и цели
          </Link>
        </div>

        {quickMetrics.length === 0 ? (
          <p className="mt-3 rounded-xl border border-slate-200 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Показателей пока нет.{' '}
            <Link href="/overview/metrics" className="underline underline-offset-2">
              Заведите первый
            </Link>{' '}
            — например, вес с целью к сроку или калории с дневной нормой.
          </p>
        ) : (
          <div className="mt-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <QuickEntry metrics={quickMetrics} today={today} />
          </div>
        )}
      </section>

      {activeMetrics.length > 0 ? (
        <section className="mt-8">
          <h2 className={sectionTitle}>Цели и показатели</h2>
          <ul className="mt-3 space-y-3">
            {activeMetrics.map((metric) => (
              <MetricCard
                key={metric.id}
                metric={metric}
                values={valuesByMetric.get(metric.id) ?? []}
                today={today}
              />
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-8">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className={sectionTitle}>Книги</h2>
          <Link href="/overview/books" className={linkClass}>
            Все книги
          </Link>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Прочитано в {year}: {finishedThisYear}
          {plannedCount > 0 ? ` · в планах: ${plannedCount}` : ''}
        </p>

        {reading.length === 0 ? (
          <p className="mt-3 rounded-xl border border-slate-200 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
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
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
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
