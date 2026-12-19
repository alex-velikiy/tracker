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
import { formatNumber, formatSigned } from '@/lib/format/number'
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
  const lines = [
    `Привычки: отмечено ${habitsMarked}${summary.habits.min > 0 ? ` (из них минимум ${summary.habits.min})` : ''}, пропусков ${summary.habits.missed}${summary.habits.rest > 0 ? `, rest-дней ${summary.habits.rest}` : ''}`,
    summary.plan.total > 0
      ? `План: сделано ${summary.plan.done} из ${summary.plan.total}`
      : 'План: на эту неделю ничего не было записано',
    summary.workouts.planned > 0
      ? `Тренировки: ${summary.workouts.done} из ${summary.workouts.planned}${summary.workouts.partial > 0 ? `, ещё ${summary.workouts.partial} не до конца` : ''}`
      : 'Тренировки: программы на эту неделю не было',
    ...(weightMetric
      ? [
          summary.weight
            ? `${weightMetric.name}: ${formatNumber(summary.weight.first)} → ${formatNumber(summary.weight.last)}${weightMetric.unit ? ` ${weightMetric.unit}` : ''} (${formatSigned(summary.weight.last - summary.weight.first)})`
            : `${weightMetric.name}: замеров за неделю нет`,
        ]
      : []),
  ]

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/review" />

      <section className="mt-8">
        <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-50">Разбор недели</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {weekLabel(weekStart, year)}
          {current ? ' · разбор сохранён, можно дополнить' : ''}
        </p>

        <ul className="mt-4 space-y-1.5 rounded-xl border border-slate-200 p-4 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-200">
          {lines.map((line) => (
            <li key={line}>{line}</li>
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
          <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">
            Уже в плане на следующую неделю
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-200">
            {nextSteps.map((item) => (
              <li key={item.id}>{item.title}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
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
          <summary className="cursor-pointer text-sm font-medium text-slate-700 dark:text-slate-200">
            Прошлые разборы: {past.length}
          </summary>
          <ul className="mt-3 space-y-3">
            {past.map((review) => (
              <li
                key={review.id}
                className="rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-800"
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">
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
