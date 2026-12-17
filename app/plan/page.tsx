import type { Metadata } from 'next'

import { AddPlanItem, type GoalOption } from '@/app/plan/add-plan-item'
import { AddGoal, GoalCard } from '@/app/plan/goal-card'
import { ImportPlan } from '@/app/plan/import-plan'
import type { MetricOption } from '@/app/plan/goal-form'
import { PlanRow } from '@/app/plan/plan-row'
import { Nav } from '@/components/nav'
import { addDaysToDate, currentDate, startOfIsoWeek } from '@/lib/dates/day'
import { listMetrics, listMetricValuesFrom } from '@/lib/db/metrics'
import { listGoals, listPlanItemsFrom } from '@/lib/db/plan'
import { getUserSettings } from '@/lib/db/spheres'
import { formatLongDate } from '@/lib/format/date'
import { goalProgress } from '@/lib/plan/goal-progress'
import {
  countDone,
  nextWeekItems,
  todayRows,
  upcomingDays,
  weekRows,
  type PlanRow as PlanRowData,
} from '@/lib/plan/view'
import { requireUser } from '@/lib/supabase/auth'

export const metadata: Metadata = {
  title: 'План — Tracker',
}

/** Насколько назад грузим замеры: хватает, чтобы найти старт цели на полгода-год. */
const METRIC_WINDOW_DAYS = 400

const WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота']

function weekdayOf(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]
}

function weekLabel(monday: string, currentYear: string): string {
  return `${formatLongDate(monday, currentYear)} – ${formatLongDate(addDaysToDate(monday, 6), currentYear)}`
}

function SectionTitle({ title, note }: { title: string; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">{title}</h2>
      {note ? <p className="text-xs text-slate-500 dark:text-slate-400">{note}</p> : null}
    </div>
  )
}

export default async function PlanPage() {
  await requireUser()

  const settings = await getUserSettings()
  const today = currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)
  const year = today.slice(0, 4)
  const monday = startOfIsoWeek(today)
  const nextMonday = addDaysToDate(monday, 7)

  const [goals, items, metrics, values] = await Promise.all([
    listGoals(),
    listPlanItemsFrom(addDaysToDate(monday, -7)),
    listMetrics(),
    listMetricValuesFrom(addDaysToDate(today, -METRIC_WINDOW_DAYS)),
  ])

  const liveGoals = goals.filter((goal) => goal.archivedAt === null)
  const activeGoals = liveGoals.filter((goal) => goal.doneOn === null)
  const doneGoals = liveGoals.filter((goal) => goal.doneOn !== null)
  const goalTitle = new Map(goals.map((goal) => [goal.id, goal.title]))
  const metricById = new Map(metrics.map((metric) => [metric.id, metric]))

  const goalOptions: GoalOption[] = activeGoals.map((goal) => ({ id: goal.id, title: goal.title }))
  const metricOptions: MetricOption[] = metrics
    .filter((metric) => metric.archivedAt === null)
    .map((metric) => ({ id: metric.id, label: metric.unit ? `${metric.name}, ${metric.unit}` : metric.name }))
  const weekOptions = [
    { value: monday, label: `Эта неделя (${weekLabel(monday, year)})` },
    { value: nextMonday, label: `Следующая (${weekLabel(nextMonday, year)})` },
  ]

  const dayRows = todayRows(items, today)
  const week = weekRows(items, today)
  const upcoming = upcomingDays(items, today)
  const nextWeek = nextWeekItems(items, today)
  const todayCount = countDone(dayRows)
  const weekCount = countDone(week)

  const activeGoalIds = new Set(activeGoals.map((goal) => goal.id))
  const stepsByGoal = new Map<string, PlanRowData[]>()
  const looseSteps: PlanRowData[] = []
  for (const row of week) {
    const goalId = row.item.goalId
    if (goalId !== null && activeGoalIds.has(goalId)) {
      const list = stepsByGoal.get(goalId) ?? []
      list.push(row)
      stepsByGoal.set(goalId, list)
    } else {
      looseSteps.push(row)
    }
  }

  const valuesByMetric = new Map<string, { date: string; value: number }[]>()
  for (const value of values) {
    const list = valuesByMetric.get(value.metricId) ?? []
    list.push({ date: value.date, value: value.value })
    valuesByMetric.set(value.metricId, list)
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/plan" />

      <div className="mt-8 space-y-2">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">План</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Цели, шаги на эту неделю и задачи на день. Несделанное не сгорает:
          оно само переходит на сегодня или на текущую неделю.
        </p>
      </div>

      <section className="mt-8 space-y-3">
        <SectionTitle
          title={`Сегодня, ${formatLongDate(today)}`}
          note={todayCount.total > 0 ? `${todayCount.done} из ${todayCount.total}` : undefined}
        />
        {dayRows.length > 0 ? (
          <ul className="space-y-2">
            {dayRows.map((row) => (
              <PlanRow
                key={row.item.id}
                item={row.item}
                carriedFrom={row.carriedFrom}
                goalTitle={row.item.goalId ? goalTitle.get(row.item.goalId) : undefined}
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            На сегодня задач нет. Одна-две конкретные — лучше, чем десять.
          </p>
        )}
        <AddPlanItem scope="day" goals={goalOptions} today={today} label="Задача на день" />
      </section>

      <section className="mt-10 space-y-3">
        <SectionTitle
          title={`Цели и шаги недели · ${weekLabel(monday, year)}`}
          note={weekCount.total > 0 ? `шагов ${weekCount.done} из ${weekCount.total}` : undefined}
        />

        {activeGoals.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Целей пока нет. Начни с двух-трёх главных: к чему идёшь в этом году.
          </p>
        ) : (
          <ul className="space-y-3">
            {activeGoals.map((goal) => {
              const metric = goal.metricId ? (metricById.get(goal.metricId) ?? null) : null
              const progress = goalProgress({
                goal,
                metric,
                values: metric ? (valuesByMetric.get(metric.id) ?? []) : [],
                today,
              })
              const steps = stepsByGoal.get(goal.id) ?? []

              return (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  deadline={progress.deadline}
                  progress={progress.progress}
                  progressPercent={progress.percent}
                  metrics={metricOptions}
                >
                  {steps.length > 0 ? (
                    <ul className="space-y-2">
                      {steps.map((row) => (
                        <PlanRow key={row.item.id} item={row.item} carriedFrom={row.carriedFrom} compact />
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      На эту неделю шагов нет.
                    </p>
                  )}
                  <AddPlanItem
                    scope="week"
                    goals={goalOptions}
                    today={today}
                    weeks={weekOptions}
                    defaultGoalId={goal.id}
                    label="Шаг на неделю"
                  />
                </GoalCard>
              )
            })}
          </ul>
        )}

        {looseSteps.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">Шаги без цели</p>
            <ul className="space-y-2">
              {looseSteps.map((row) => (
                <PlanRow key={row.item.id} item={row.item} carriedFrom={row.carriedFrom} compact />
              ))}
            </ul>
          </div>
        ) : null}

        <AddGoal metrics={metricOptions} />
        <ImportPlan />
      </section>

      {upcoming.length > 0 || nextWeek.length > 0 ? (
        <section className="mt-10 space-y-4">
          <SectionTitle title="Дальше" />

          {upcoming.map((day) => (
            <div key={day.date} className="space-y-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {formatLongDate(day.date, year)}, {weekdayOf(day.date)}
              </p>
              <ul className="space-y-2">
                {day.items.map((item) => (
                  <PlanRow
                    key={item.id}
                    item={item}
                    goalTitle={item.goalId ? goalTitle.get(item.goalId) : undefined}
                    compact
                  />
                ))}
              </ul>
            </div>
          ))}

          {nextWeek.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Следующая неделя, {weekLabel(nextMonday, year)}
              </p>
              <ul className="space-y-2">
                {nextWeek.map((item) => (
                  <PlanRow
                    key={item.id}
                    item={item}
                    goalTitle={item.goalId ? goalTitle.get(item.goalId) : undefined}
                    compact
                  />
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      {doneGoals.length > 0 ? (
        <section className="mt-10 space-y-3">
          <SectionTitle title="Достигнутые цели" note={String(doneGoals.length)} />
          <ul className="space-y-3">
            {doneGoals.map((goal) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                deadline={goal.doneOn ? `достигнута ${formatLongDate(goal.doneOn, year)}` : null}
                progress={null}
                progressPercent={null}
                metrics={metricOptions}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  )
}
