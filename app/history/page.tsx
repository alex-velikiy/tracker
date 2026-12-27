import type { Metadata } from 'next'
import Link from 'next/link'

import { HabitMosaic, MOSAIC_WEEKS } from '@/app/history/habit-mosaic'
import { XpChart, type ChartSphere } from '@/app/history/xp-chart'
import { Nav } from '@/components/nav'
import { addDaysToDate, currentDate, startOfIsoWeek, type IsoDate } from '@/lib/dates/day'
import { getActiveSeason, listEntriesFrom } from '@/lib/db/entries'
import { getUserSettings, listSpheres, splitByArchived } from '@/lib/db/spheres'
import { listTasks } from '@/lib/db/tasks'
import { formatDelta, STATUS_LABELS } from '@/lib/format/status'
import { buildXpSeries, groupEntriesByDay } from '@/lib/scoring/history'
import { statusByTaskAndDate } from '@/lib/scoring/streak'
import { requireUser } from '@/lib/supabase/auth'
import { sphereColorVars } from '@/lib/ui/sphere-colors'

export const metadata: Metadata = {
  title: 'История — Tracker',
}

const RANGES = [
  { key: '30', label: '30 дней', days: 30 },
  { key: '90', label: '90 дней', days: 90 },
  { key: 'season', label: 'Сезон', days: null },
] as const

/** Сколько последних дней журнала показывать сразу. */
const OPEN_DAYS = 7

type RangeKey = (typeof RANGES)[number]['key']

function isRangeKey(value: string | undefined): value is RangeKey {
  return RANGES.some((range) => range.key === value)
}

function formatDay(date: IsoDate): string {
  const months = [
    'января',
    'февраля',
    'марта',
    'апреля',
    'мая',
    'июня',
    'июля',
    'августа',
    'сентября',
    'октября',
    'ноября',
    'декабря',
  ]
  const [, month, day] = date.split('-')
  return `${Number(day)} ${months[Number(month) - 1]}`
}

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>
}) {
  await requireUser()

  const { range } = await searchParams
  const activeRange: RangeKey = isRangeKey(range) ? range : '30'

  const [spheres, tasks, season, settings] = await Promise.all([
    listSpheres(),
    listTasks(),
    getActiveSeason(),
    getUserSettings(),
  ])

  const today = currentDate(
    new Date(),
    settings?.timezone ?? 'UTC',
    settings?.dayCutoffHour ?? 4,
  )

  const { active: activeSpheres } = splitByArchived(spheres)
  const sphereById = new Map(spheres.map((sphere) => [sphere.id, sphere]))
  const taskById = new Map(tasks.map((task) => [task.id, task]))

  // Журнал грузится с начала сезона независимо от выбранного окна: точка
  // отсчёта графика должна совпадать с тем, что показывает дашборд.
  const seasonStart = season?.startDate ?? today
  const mosaicStart = addDaysToDate(startOfIsoWeek(today), -7 * (MOSAIC_WEEKS - 1))
  const allEntries = await listEntriesFrom(mosaicStart < seasonStart ? mosaicStart : seasonStart)
  // XP — только активного сезона, мозаика — поведение и границ сезона не знает.
  const entries = allEntries.filter((entry) => entry.seasonId === season?.id)
  const activeSphereIds = new Set(activeSpheres.map((sphere) => sphere.id))
  const habits = tasks.filter(
    (task) => task.kind === 'daily' && task.archivedAt === null && activeSphereIds.has(task.sphereId),
  )

  const selected = RANGES.find((item) => item.key === activeRange) ?? RANGES[0]
  const rangeStart =
    selected.days === null ? seasonStart : addDaysToDate(today, -(selected.days - 1))
  const fromDate = rangeStart < seasonStart ? seasonStart : rangeStart

  const points = buildXpSeries({
    entries,
    spheres: activeSpheres.map((sphere) => ({
      id: sphere.id,
      hpFloor: sphere.hpFloor,
    })),
    fromDate,
    toDate: today,
  })

  const chartSpheres: ChartSphere[] = activeSpheres.map((sphere) => ({
    id: sphere.id,
    name: sphere.name,
    color: sphere.color,
  }))

  const days = groupEntriesByDay(
    entries.filter((entry) => entry.date >= fromDate && entry.date <= today),
  )

  function renderDay(day: (typeof days)[number]) {
    return (
              <li
                key={day.date}
                className="card p-4"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-medium text-ink">
                    {formatDay(day.date)}
                  </h3>
                  <span
                    className={`text-xs tabular-nums ${
                      day.xpTotal < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-muted'
                    }`}
                  >
                    {formatDelta(day.xpTotal)} XP
                  </span>
                </div>

                <ul className="mt-2 space-y-1.5">
                  {day.entries.map((entry) => {
                    const sphere = sphereById.get(entry.sphereId)
                    const task = entry.taskId ? taskById.get(entry.taskId) : undefined

                    return (
                      <li
                        key={entry.id}
                        className="flex items-baseline gap-2 text-xs"
                      >
                        <span
                          aria-hidden
                          style={sphereColorVars(sphere?.color ?? '#64748b')}
                          className="sphere-bg size-2 shrink-0 translate-y-px rounded-full"
                        />
                        <span className="min-w-0 flex-1 truncate text-ink-2">
                          {task?.title ?? entry.note ?? 'Корректировка'}
                        </span>
                        <span className="shrink-0 text-muted">
                          {STATUS_LABELS[entry.status]}
                        </span>
                        <span className="w-12 shrink-0 text-right tabular-nums text-ink-2">
                          {formatDelta(entry.xpDelta)}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </li>
    )
  }

  return (
    <main className="page">
      <Nav current="/history" />

      <div className="mt-1 space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          История
        </h1>
        <p className="text-sm text-muted">
Привычки по дням, опыт по сферам и журнал.
        </p>
      </div>

      {habits.length > 0 ? (
        <section className="mt-5" aria-label="Привычки по дням">
          <HabitMosaic tasks={habits} sphereById={sphereById} statuses={statusByTaskAndDate(allEntries)} today={today} closedThrough={settings?.lastProcessedDate ?? null} />
        </section>
      ) : null}

      {/* Один ряд фильтров над всем, что он задаёт */}
      <nav className="mt-8 flex gap-1" aria-label="Период">
        {RANGES.map((item) => {
          const isCurrent = item.key === activeRange
          return (
            <Link
              key={item.key}
              href={`/history?range=${item.key}`}
              aria-current={isCurrent ? 'true' : undefined}
              className={
                isCurrent
                  ? 'rounded-xl bg-accent px-3 py-1.5 text-sm font-medium text-on-accent'
                  : 'rounded-xl px-3 py-1.5 text-sm text-ink-2 transition-colors hover:bg-sunken'
              }
            >
              {item.label}
            </Link>
          )
        })}
      </nav>

      {activeSpheres.length === 0 ? (
        <p className="card mt-6 px-4 py-8 text-center text-sm text-muted">
          Сначала нужна хотя бы одна сфера —{' '}
          <Link href="/spheres" className="underline underline-offset-2">
            создайте её
          </Link>
          .
        </p>
      ) : (
        <section className="mt-6">
          <h2 className="font-semibold text-ink">
            XP по сферам
          </h2>

          <div className="card mt-3 p-4">
            <XpChart points={points} spheres={chartSpheres} />
          </div>

          {/* Таблица-двойник: график не должен быть единственным способом
              прочитать значение */}
          <details className="mt-3 group">
            <summary className="cursor-pointer text-xs text-muted hover:text-ink-2">
              Показать таблицей
            </summary>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-muted">
                  <tr>
                    <th scope="col" className="py-1.5 pr-3 font-medium">
                      Дата
                    </th>
                    {chartSpheres.map((sphere) => (
                      <th
                        key={sphere.id}
                        scope="col"
                        className="py-1.5 pr-3 font-medium"
                      >
                        {sphere.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="text-ink-2">
                  {[...points].reverse().map((point) => (
                    <tr
                      key={point.date}
                      className="border-t border-line"
                    >
                      <th
                        scope="row"
                        className="py-1.5 pr-3 font-normal whitespace-nowrap"
                      >
                        {formatDay(point.date)}
                      </th>
                      {chartSpheres.map((sphere) => (
                        <td key={sphere.id} className="py-1.5 pr-3 tabular-nums">
                          {point.values[sphere.id]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      )}

      <section className="mt-10">
        <h2 className="font-semibold text-ink">
          Журнал
        </h2>

        {days.length === 0 ? (
          <p className="card mt-3 px-4 py-8 text-center text-sm text-muted">
            За этот период записей нет.
          </p>
        ) : (
          <>
            <ul className="mt-3 space-y-3">{days.slice(0, OPEN_DAYS).map(renderDay)}</ul>
            {days.length > OPEN_DAYS ? (
              <details className="mt-3">
                <summary className="cursor-pointer px-1 py-2 text-sm font-medium text-accent">
                  Показать ещё дней: {days.length - OPEN_DAYS}
                </summary>
                <ul className="mt-2 space-y-3">{days.slice(OPEN_DAYS).map(renderDay)}</ul>
              </details>
            ) : null}
          </>
        )}
      </section>
    </main>
  )
}
