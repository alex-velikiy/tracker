import type { Metadata } from 'next'
import Link from 'next/link'

import { ReviewForm } from '@/app/review/review-form'
import { Nav } from '@/components/nav'
import { addDaysToDate, currentDate } from '@/lib/dates/day'
import { listEntriesFrom } from '@/lib/db/entries'
import { listMetrics, listMetricValuesFor } from '@/lib/db/metrics'
import { listPlanItemsFrom } from '@/lib/db/plan'
import { listWeeklyReviews } from '@/lib/db/review'
import { getUserSettings, listSpheres } from '@/lib/db/spheres'
import { listTasks } from '@/lib/db/tasks'
import { listWorkoutProgram, listWorkoutSetsFrom } from '@/lib/db/training'
import { formatLongDate } from '@/lib/format/date'
import { formatSigned, formatWithUnit } from '@/lib/format/number'
import { findWeightMetric } from '@/lib/home/focus'
import { reviewWeekStart, summarizeWeek } from '@/lib/review/summary'
import { requireUser } from '@/lib/supabase/auth'

export const metadata: Metadata = {
  title: 'Разбор недели — Tracker',
}

function weekLabel(monday: string, year: string): string {
  return `${formatLongDate(monday, year)} – ${formatLongDate(addDaysToDate(monday, 6), year)}`
}

/**
 * Разбор недели: что было по цифрам, три вопроса и шаги на следующую неделю.
 * Цифры — для опоры, а не для оценки: неделя могла быть плохой, и это нормально.
 */
export default async function ReviewPage() {
  await requireUser()

  const settings = await getUserSettings()
  const today = currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)
  const weekStart = reviewWeekStart(today)
  const nextWeek = addDaysToDate(weekStart, 7)
  const year = today.slice(0, 4)

  const [reviews, spheres, tasks, entries, planItems, program, workoutSets, metrics] = await Promise.all([
    listWeeklyReviews(),
    listSpheres(),
    listTasks(),
    listEntriesFrom(weekStart),
    listPlanItemsFrom(weekStart),
    listWorkoutProgram(),
    listWorkoutSetsFrom(weekStart),
    listMetrics(),
  ])

  const weightMetric = findWeightMetric(metrics)
  const weightValues = weightMetric
    ? (await listMetricValuesFor(weightMetric.id, weekStart)).map((value) => ({
        date: value.date,
        value: value.value,
      }))
    : []

  // Как на главной: привычки из архивных сфер не считаем.
  const activeSphereIds = new Set(
    spheres.filter((sphere) => sphere.archivedAt === null).map((sphere) => sphere.id),
  )
  const dailyTaskIds = new Set(
    tasks
      .filter(
        (task) =>
          task.kind === 'daily' && task.archivedAt === null && activeSphereIds.has(task.sphereId),
      )
      .map((task) => task.id),
  )
  const summary = summarizeWeek({
    weekStart,
    today,
    entries,
    dailyTaskIds,
    planItems,
    program,
    workoutSets,
    weightValues,
  })

  const current = reviews.find((review) => review.weekStart === weekStart)
  const past = reviews.filter((review) => review.weekStart !== weekStart)
  const nextSteps = planItems.filter(
    (item) => item.archivedAt === null && item.scope === 'week' && item.date === nextWeek,
  )

  const habitsMarked = summary.habits.done + summary.habits.min
  const habitsDue = habitsMarked + summary.habits.missed
  const tiles: { label: string; value: string; detail: string; percent: number | null }[] = [
    {
      label: 'Привычки',
      value: `${habitsMarked} из ${habitsDue}`,
      detail: [
        summary.habits.min > 0 ? `минимум ${summary.habits.min}` : null,
        summary.habits.rest > 0 ? `отдых ${summary.habits.rest}` : null,
      ]
        .filter(Boolean)
        .join(', '),
      percent: habitsDue > 0 ? (habitsMarked / habitsDue) * 100 : 0,
    },
    {
      label: 'План',
      value: summary.plan.total > 0 ? `${summary.plan.done} из ${summary.plan.total}` : 'пусто',
      detail: summary.plan.total > 0 ? 'задач и шагов' : 'ничего не записано',
      percent: summary.plan.total > 0 ? (summary.plan.done / summary.plan.total) * 100 : 0,
    },
    {
      label: 'Тренировки',
      value: summary.workouts.planned > 0 ? `${summary.workouts.done} из ${summary.workouts.planned}` : 'нет',
      detail:
        summary.workouts.partial > 0
          ? `ещё ${summary.workouts.partial} не до конца`
          : summary.workouts.planned > 0
            ? 'по программе'
            : 'программы не было',
      percent: summary.workouts.planned > 0 ? (summary.workouts.done / summary.workouts.planned) * 100 : 0,
    },
    ...(weightMetric
      ? [
          {
            label: weightMetric.name,
            value: summary.weight ? formatWithUnit(summary.weight.last, weightMetric.unit) : 'нет замеров',
            detail: summary.weight ? `за неделю ${formatSigned(summary.weight.last - summary.weight.first)}` : '',
            percent: null,
          },
        ]
      : []),
  ]

  return (
    <main className="page">
      <Nav current="/review" />

      <section className="mt-1">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Разбор недели</h1>
        <p className="mt-1 text-sm text-muted">
          {weekLabel(weekStart, year)}
          {current ? ' · разбор сохранён, можно дополнить' : ''}
        </p>

        <ul className="mt-4 grid grid-cols-2 gap-3">
          {tiles.map((tile) => (
            <li key={tile.label} className="card p-3.5">
              <p className="text-xs text-muted">{tile.label}</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-ink">{tile.value}</p>
              {tile.percent !== null ? (
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line">
                  <span className="block h-full rounded-full bg-good" style={{ width: `${tile.percent}%` }} />
                </span>
              ) : null}
              <p className="mt-1.5 text-xs text-muted">{tile.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <ReviewForm
          key={weekStart}
          weekStart={weekStart}
          wentWell={current?.wentWell ?? ''}
          gotInWay={current?.gotInWay ?? ''}
          focus={current?.focus ?? ''}
          nextWeekLabel={weekLabel(nextWeek, year)}
        />
      </section>

      {nextSteps.length > 0 ? (
        <section className="mt-8">
          <h2 className="font-semibold text-ink">
            Уже в плане на следующую неделю
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-2">
            {nextSteps.map((item) => (
              <li key={item.id}>{item.title}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">
            Поправить или убрать — на странице{' '}
            <Link href="/plan" className="underline underline-offset-2">
              «План»
            </Link>
            .
          </p>
        </section>
      ) : null}

      {past.length > 0 ? (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm font-medium text-ink-2">
            Прошлые разборы: {past.length}
          </summary>
          <ul className="mt-3 space-y-3">
            {past.map((review) => (
              <li
                key={review.id}
                className="card p-4 text-sm"
              >
                <p className="text-xs text-muted">
                  {weekLabel(review.weekStart, year)}
                </p>
                {review.wentWell ? <p className="mt-2 whitespace-pre-line">✓ {review.wentWell}</p> : null}
                {review.gotInWay ? <p className="mt-1 whitespace-pre-line">✗ {review.gotInWay}</p> : null}
                {review.focus ? <p className="mt-1 whitespace-pre-line">→ {review.focus}</p> : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </main>
  )
}
