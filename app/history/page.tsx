import type { Metadata } from 'next'
import Link from 'next/link'

import { XpChart, type ChartSphere } from '@/app/history/xp-chart'
import { Nav } from '@/components/nav'
import { addDaysToDate, currentDate, type IsoDate } from '@/lib/dates/day'
import { getActiveSeason, listEntriesFrom } from '@/lib/db/entries'
import { getUserSettings, listSpheres, splitByArchived } from '@/lib/db/spheres'
import { listTasks } from '@/lib/db/tasks'
import { formatDelta, STATUS_LABELS } from '@/lib/format/status'
import { buildXpSeries, groupEntriesByDay } from '@/lib/scoring/history'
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
  const entries = season
    ? (await listEntriesFrom(seasonStart)).filter(
        (entry) => entry.seasonId === season.id,
      )
    : []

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

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/history" />

      <div className="mt-8 space-y-2">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">
          История
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Динамика по сферам и журнал по дням. Записи не редактируются — только
          добавляются.
        </p>
      </div>

      {/* Один ряд фильтров над всем, что он задаёт */}
      <nav className="mt-6 flex gap-1" aria-label="Период">
        {RANGES.map((item) => {
          const isCurrent = item.key === activeRange
          return (
            <Link
              key={item.key}
              href={`/history?range=${item.key}`}
              aria-current={isCurrent ? 'true' : undefined}
              className={
                isCurrent
                  ? 'rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'rounded-lg px-3 py-1.5 text-sm text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }
            >
              {item.label}
            </Link>
          )
        })}
      </nav>

      {activeSpheres.length === 0 ? (
        <p className="mt-6 rounded-xl border border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Сначала нужна хотя бы одна сфера —{' '}
          <Link href="/spheres" className="underline underline-offset-2">
            создайте её
          </Link>
          .
        </p>
      ) : (
        <section className="mt-6">
          <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">
            XP по сферам
          </h2>

          <div className="mt-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <XpChart points={points} spheres={chartSpheres} />
          </div>

          {/* Таблица-двойник: график не должен быть единственным способом
              прочитать значение */}
          <details className="mt-3 group">
            <summary className="cursor-pointer text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200">
              Показать таблицей
            </summary>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-500 dark:text-slate-400">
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
                <tbody className="text-slate-700 dark:text-slate-200">
                  {[...points].reverse().map((point) => (
                    <tr
                      key={point.date}
                      className="border-t border-slate-100 dark:border-slate-800"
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
        <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">
          Журнал
        </h2>

        {days.length === 0 ? (
          <p className="mt-3 rounded-xl border border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
            За этот период записей нет.
          </p>
        ) : (
          <ul className="mt-3 space-y-4">
            {days.map((day) => (
              <li
                key={day.date}
                className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-medium text-slate-900 dark:text-slate-50">
                    {formatDay(day.date)}
                  </h3>
                  <span
                    className={`text-xs tabular-nums ${
                      day.xpTotal < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-500 dark:text-slate-400'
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
                        <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-slate-200">
                          {task?.title ?? entry.note ?? 'Корректировка'}
                        </span>
                        <span className="shrink-0 text-slate-500 dark:text-slate-400">
                          {STATUS_LABELS[entry.status]}
                        </span>
                        <span className="w-12 shrink-0 text-right tabular-nums text-slate-600 dark:text-slate-300">
                          {formatDelta(entry.xpDelta)}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
