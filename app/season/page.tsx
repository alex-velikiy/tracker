import type { Metadata } from 'next'

import { EditSeasonForm, EndSeasonForm } from '@/app/season/season-forms'
import { Nav } from '@/components/nav'
import { currentDate, type IsoDate } from '@/lib/dates/day'
import { listEntriesBySeasons, listSeasons } from '@/lib/db/seasons'
import { getUserSettings, listSpheres } from '@/lib/db/spheres'
import { pluralize } from '@/lib/format/plural'
import { formatDelta } from '@/lib/format/status'
import {
  seasonBounds,
  summarizeSeason,
  type SeasonSummary,
  type SummarySphere,
} from '@/lib/scoring/season'
import { requireUser } from '@/lib/supabase/auth'
import { sphereColorVars } from '@/lib/ui/sphere-colors'
import type { Entry, Season } from '@/lib/types/domain'
import { nextSeasonName, SEASON_DEFAULT_LENGTH } from '@/lib/validation/seasons'

export const metadata: Metadata = {
  title: 'Сезон — Tracker',
}

function formatDate(date: IsoDate): string {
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

function SphereResults({ summary }: { summary: SeasonSummary }) {
  if (summary.spheres.length === 0) return null

  return (
    <ul className="mt-4 space-y-2">
      {summary.spheres.map((result) => (
        <li key={result.sphereId} className="flex items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2 text-sm">
            <span
              aria-hidden
              style={sphereColorVars(result.color)}
              className="sphere-bg size-2.5 shrink-0 rounded-full"
            />
            <span className="truncate text-slate-700 dark:text-slate-200">
              {result.name}
            </span>
          </span>

          <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
            ур. {result.progress.level} · {result.progress.displayXp} XP
          </span>
        </li>
      ))}
    </ul>
  )
}

function Counters({ summary }: { summary: SeasonSummary }) {
  const items = [
    { label: 'активных дней', value: summary.activeDays },
    { label: 'полностью', value: summary.fullCount },
    { label: 'минимум', value: summary.minCount },
    { label: 'пропусков', value: summary.missedCount },
    { label: 'rest-дней', value: summary.restCount },
  ].filter((item) => item.value > 0)

  if (items.length === 0) return null

  return (
    <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
      {items.map((item) => (
        <li key={item.label}>
          <span className="tabular-nums text-slate-700 dark:text-slate-200">
            {item.value}
          </span>{' '}
          {item.label}
        </li>
      ))}
    </ul>
  )
}

export default async function SeasonPage() {
  await requireUser()

  const [seasons, spheres, settings] = await Promise.all([
    listSeasons(),
    listSpheres(),
    getUserSettings(),
  ])

  const today = currentDate(
    new Date(),
    settings?.timezone ?? 'UTC',
    settings?.dayCutoffHour ?? 4,
  )

  const entries = await listEntriesBySeasons(seasons.map((season) => season.id))
  const entriesBySeason = new Map<string, Entry[]>()
  for (const entry of entries) {
    const list = entriesBySeason.get(entry.seasonId)
    if (list) list.push(entry)
    else entriesBySeason.set(entry.seasonId, [entry])
  }

  // Итоги считаются по всем сферам, включая архивные: сфера могла работать
  // весь сезон, а в архив уйти вчера — вычёркивать её из итогов нечестно.
  const summarySpheres: SummarySphere[] = spheres.map((sphere) => ({
    id: sphere.id,
    name: sphere.name,
    color: sphere.color,
    xpPerLevel: sphere.xpPerLevel,
    hpFloor: sphere.hpFloor,
  }))

  function summaryFor(season: Season): SeasonSummary {
    const seasonEntries = entriesBySeason.get(season.id) ?? []
    const touched = new Set(seasonEntries.map((entry) => entry.sphereId))

    return summarizeSeason({
      entries: seasonEntries,
      spheres: summarySpheres.filter((sphere) => touched.has(sphere.id)),
    })
  }

  const current = seasons.find((season) => season.endedAt === null)
  const past = seasons.filter((season) => season.endedAt !== null)

  const bounds = current
    ? seasonBounds({
        startDate: current.startDate,
        lengthDays: current.lengthDays,
        today,
      })
    : null

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/season" />

      <div className="mt-8 space-y-2">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">
          Сезон
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          XP не копится бесконечно. В конце сезона итоги уходят в архив, счётчики
          начинаются заново — иначе шкала обесценивает и рекорд, и провал.
        </p>
      </div>

      {current && bounds ? (
        <section className="mt-6">
          {bounds.isOver ? (
            <p className="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
              Срок сезона вышел {formatDate(bounds.endDate)}. Ничего не сломалось —
              отмечаться можно и дальше, но пора подвести итоги и начать новый.
            </p>
          ) : null}

          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-medium text-slate-900 dark:text-slate-50">
                  {current.name}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {formatDate(bounds.startDate)} — {formatDate(bounds.endDate)} ·{' '}
                  {bounds.isOver
                    ? `${pluralize(bounds.totalDays, 'день', 'дня', 'дней')}, срок вышел`
                    : `день ${bounds.dayNumber} из ${bounds.totalDays}, осталось ${pluralize(bounds.daysLeft, 'день', 'дня', 'дней')}`}
                </p>
              </div>

              <EditSeasonForm season={current} />
            </div>

            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-slate-400 dark:bg-slate-500"
                style={{
                  width: `${Math.min(100, Math.round((bounds.dayNumber / bounds.totalDays) * 100))}%`,
                }}
              />
            </div>

            <SphereResults summary={summaryFor(current)} />
            <Counters summary={summaryFor(current)} />
          </div>

          <div className="mt-4">
            <EndSeasonForm
              suggestedName={nextSeasonName(seasons.length)}
              suggestedLength={current.lengthDays || SEASON_DEFAULT_LENGTH}
              isOver={bounds.isOver}
            />
          </div>
        </section>
      ) : (
        <p className="mt-6 rounded-xl border border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Активного сезона нет. Он создаётся при регистрации — если пропал, это
          баг.
        </p>
      )}

      {past.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Прошлые сезоны
          </h2>

          <ul className="mt-3 space-y-3">
            {past.map((season) => {
              const summary = summaryFor(season)
              const bounds = seasonBounds({
                startDate: season.startDate,
                lengthDays: season.lengthDays,
                today,
              })

              return (
                <li
                  key={season.id}
                  className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-medium text-slate-900 dark:text-slate-50">
                      {season.name}
                    </h3>
                    <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {formatDelta(summary.totalXp)} XP
                    </span>
                  </div>

                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {formatDate(bounds.startDate)} — {formatDate(bounds.endDate)}
                  </p>

                  <SphereResults summary={summary} />
                  <Counters summary={summary} />
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}
    </main>
  )
}
