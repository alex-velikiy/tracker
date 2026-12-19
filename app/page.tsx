import Link from 'next/link'

import { AdhocButton } from '@/app/adhoc-button'
import { ChecklistRow } from '@/app/checklist-row'
import { FocusCard, LevelBar } from '@/app/focus-card'
import { PlanToday } from '@/app/plan/plan-today'
import { SportToday } from '@/app/sport/sport-today'
import { WeightCard } from '@/app/weight-card'
import { Nav } from '@/components/nav'
import { SphereBar } from '@/components/sphere-bar'
import { addDaysToDate, currentDate, startOfIsoWeek } from '@/lib/dates/day'
import { closeDaysIfNeeded, type ClosingResult } from '@/lib/db/day-closing'
import { getActiveSeason, listEntriesFrom } from '@/lib/db/entries'
import { listMetrics, listMetricValuesFor } from '@/lib/db/metrics'
import { listGoals, listPlanItemsFrom } from '@/lib/db/plan'
import { listWeeklyReviews } from '@/lib/db/review'
import { getUserSettings, listSpheres, splitByArchived } from '@/lib/db/spheres'
import { listTasks } from '@/lib/db/tasks'
import { listWorkoutProgram, listWorkoutSetsFrom } from '@/lib/db/training'
import { findWeightMetric, overallLevel, pickMainTask } from '@/lib/home/focus'
import { todayRows, weekRows } from '@/lib/plan/view'
import { reviewReminder, weekFocus } from '@/lib/review/summary'
import { adhocCountByTask, dayStatusByTask, isMarked, xpForDate } from '@/lib/scoring/day'
import { seasonBounds } from '@/lib/scoring/season'
import {
  perfectDays,
  streakInfo,
  restDaysLeft,
  statusByTaskAndDate,
} from '@/lib/scoring/streak'
import { sphereProgress, sumXp, xpBySphere } from '@/lib/scoring/xp'
import { requireUser } from '@/lib/supabase/auth'
import { workoutFor, workoutProgress } from '@/lib/training/today'

/**
 * Насколько глубоко грузим журнал для серий. Сезон обычно короче, но серия —
 * это про поведение, а не про счёт, и на границе сезона она не обрывается.
 */
const STREAK_WINDOW_DAYS = 200

/** Окно для графика веса — как в «Обзоре», чтобы старт цели считался одинаково. */
const WEIGHT_WINDOW_DAYS = 400

/**
 * Что произошло при закрытии дня.
 *
 * Три пропущенных дня — это три отдельные записи, а не один общий минус, и
 * пользователь должен видеть, из чего сложилась цифра. Тон намеренно ровный:
 * система обязана пережить плохую неделю, а не добить за неё.
 */
function ClosingNotice({ closing }: { closing: ClosingResult | null }) {
  if (closing === null) return null

  if (!closing.ok) {
    return (
      <p className="mt-6 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
        Не удалось закрыть пропущенные дни: {closing.message}. Отмечаться можно —
        штрафы начислятся при следующей загрузке.
      </p>
    )
  }

  if (closing.daysClosed === 0 || closing.inserted === 0) return null

  const partial = closing.inserted !== closing.missedCount + closing.restCount

  return (
    <div className="mt-6 rounded-lg bg-slate-50 px-4 py-3 text-sm dark:bg-slate-900">
      <p className="text-slate-700 dark:text-slate-200">
        Пока вас не было, закрыто дней: {closing.daysClosed}.
      </p>

      {partial ? (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Часть дней уже закрыло другое устройство — повторно ничего не начислено.
        </p>
      ) : (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Пропусков: {closing.missedCount}
          {closing.xpLost !== 0 ? ` на ${closing.xpLost} XP` : ''}
          {closing.restCount > 0 ? ` · rest-дней: ${closing.restCount}` : ''}. Это
          уже позади — сегодня считается с чистого листа.
        </p>
      )}
    </div>
  )
}

export default async function DashboardPage() {
  await requireUser()

  const [spheres, tasks, season, settings] = await Promise.all([
    listSpheres(),
    listTasks(),
    getActiveSeason(),
    getUserSettings(),
  ])

  const now = new Date()

  // Закрытие дня — до чтения журнала, чтобы штрафы попали в то, что покажем.
  // Крона в полночь нет: пропущенные дни начисляются здесь, при загрузке.
  const closing: ClosingResult | null =
    season && settings ? await closeDaysIfNeeded({ now, settings, tasks }) : null

  const today = currentDate(
    now,
    settings?.timezone ?? 'UTC',
    settings?.dayCutoffHour ?? 4,
  )

  // Окно шире сезона: XP считается по активному сезону, а серия — поведение,
  // а не счёт, и обрываться на границе сезона она не должна.
  const streakWindowStart = addDaysToDate(today, -STREAK_WINDOW_DAYS)
  const windowStart =
    season && season.startDate < streakWindowStart ? season.startDate : streakWindowStart

  const [entries, goals, planItems, program, workoutSets, weight, reviews] = await Promise.all([
    season ? listEntriesFrom(windowStart) : Promise.resolve([]),
    listGoals(),
    listPlanItemsFrom(addDaysToDate(startOfIsoWeek(today), -7)),
    listWorkoutProgram(),
    listWorkoutSetsFrom(today),
    listMetrics().then(async (metrics) => {
      const metric = findWeightMetric(metrics)
      if (metric === null) return { metric: null, values: [] }
      const values = await listMetricValuesFor(metric.id, addDaysToDate(today, -WEIGHT_WINDOW_DAYS))
      return { metric, values: values.map((value) => ({ date: value.date, value: value.value })) }
    }),
    // Разбор — дополнение: если таблицы ещё нет или запрос упал, главная работает без него.
    listWeeklyReviews(3).catch(() => []),
  ])
  const reminder = reviewReminder(reviews, today)
  const focusOfWeek = weekFocus(reviews, today)
  const weightMetric = weight.metric
  const weightValues = weight.values
  const workout = workoutFor(today, program.days, program.exercises)
  const liveGoals = goals.filter((goal) => goal.archivedAt === null)
  const goalTitle = new Map(goals.map((goal) => [goal.id, goal.title]))
  const seasonEntries = entries.filter((entry) => entry.seasonId === season?.id)

  const { active: activeSpheres } = splitByArchived(spheres)
  const sphereById = new Map(activeSpheres.map((sphere) => [sphere.id, sphere]))
  const activeSphereIds = new Set(sphereById.keys())

  const activeTasks = tasks.filter(
    (task) => task.archivedAt === null && activeSphereIds.has(task.sphereId),
  )
  const dailyTasks = activeTasks.filter((task) => task.kind === 'daily')
  const adhocTasks = activeTasks.filter((task) => task.kind === 'adhoc')

  // XP — только по активному сезону; состояние дня и серии — по всему окну.
  const totals = xpBySphere(seasonEntries)
  const statuses = dayStatusByTask(entries, today)
  const adhocCounts = adhocCountByTask(entries, today)
  const todayXp = xpForDate(seasonEntries, today)
  const dayStatuses = statusByTaskAndDate(entries)

  const seasonIsOver = season
    ? seasonBounds({
        startDate: season.startDate,
        lengthDays: season.lengthDays,
        today,
      }).isOver
    : false

  const markedCount = dailyTasks.filter((task) => isMarked(statuses.get(task.id))).length

  const dayRows = todayRows(planItems, today)
  const weekPlanRows = weekRows(planItems, today)
  const mainTask = pickMainTask(dayRows, weekPlanRows)
  const level = overallLevel(
    activeSpheres.map((sphere) =>
      sphereProgress({
        rawXp: totals.get(sphere.id) ?? 0,
        hpFloor: sphere.hpFloor,
        xpPerLevel: sphere.xpPerLevel,
        levelGrowthPercent: sphere.levelGrowthPercent,
      }),
    ),
  )

  const perfect = perfectDays({ statuses: dayStatuses, tasks: dailyTasks, today })

  // Порядок привычек не меняется при отметке: строка не должна уезжать из-под пальца.
  const habitRows = dailyTasks.map((task) => ({
    task,
    status: statuses.get(task.id),
    streak: streakInfo({
      statuses: dayStatuses,
      taskId: task.id,
      today,
      createdDate: task.createdDate,
    }),
  }))

  function renderHabit(row: (typeof habitRows)[number]) {
    return (
      <ChecklistRow
        key={row.task.id}
        task={row.task}
        sphere={sphereById.get(row.task.sphereId)}
        status={row.status}
        streak={row.streak}
        rest={restDaysLeft({
          entries,
          taskId: row.task.id,
          restDaysPerWeek: row.task.restDaysPerWeek,
          today,
        })}
      />
    )
  }

  if (activeSpheres.length === 0) {
    return (
      <main className="mx-auto w-full max-w-2xl px-6 py-8">
        <Nav current="/" />
        <div className="mt-8 rounded-xl border border-slate-200 px-4 py-10 text-center dark:border-slate-800">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Система пустая — её нужно настроить под себя.
          </p>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Начните со{' '}
            <Link href="/spheres" className="underline underline-offset-2">
              сфер
            </Link>
            , потом заведите{' '}
            <Link href="/tasks" className="underline underline-offset-2">
              события
            </Link>
            .
          </p>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/" />

      <ClosingNotice closing={closing} />

      {seasonIsOver ? (
        <p className="mt-6 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Срок сезона вышел. Отмечаться можно и дальше —{' '}
          <Link href="/season" className="underline underline-offset-2">
            подведите итоги
          </Link>
          , когда будет настроение.
        </p>
      ) : null}

      {reminder !== null ? (
        <Link
          href="/review"
          className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-sky-300 bg-sky-50 px-4 py-3 text-sm text-sky-900 transition-colors hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-100 dark:hover:bg-sky-900"
        >
          <span>
            {reminder === 'this-week'
              ? 'Воскресенье — время разобрать неделю и записать шаги на следующую'
              : 'Разбор прошлой недели ещё не сделан — пять минут, и неделя спланирована'}
          </span>
          <span className="shrink-0 text-xs">разбор →</span>
        </Link>
      ) : null}

      <FocusCard
        item={mainTask}
        goalTitle={mainTask?.goalId ? goalTitle.get(mainTask.goalId) : undefined}
        hasGoals={liveGoals.length > 0}
        weekFocus={focusOfWeek}
      />

      <SportToday
        hasProgram={program.days.some((day) => day.archivedAt === null)}
        workout={workout}
        progress={workoutProgress(workout, workoutSets, today)}
      />

      <section className="mt-8">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">
            Привычки на сегодня
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {dailyTasks.length > 0 ? `${markedCount} из ${dailyTasks.length} · ` : ''}
            {todayXp > 0 ? '+' : ''}
            {todayXp} XP
          </p>
        </div>

        {perfect.thisWeek > 0 || perfect.streak > 1 ? (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {[
              perfect.thisWeek > 0 ? `Идеальных дней на неделе: ${perfect.thisWeek}` : null,
              perfect.streak > 1
                ? `${perfect.thisWeek > 0 ? 'подряд' : 'Идеальных дней подряд'}: ${perfect.streak}`
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        ) : null}

        {dailyTasks.length === 0 ? (
          <p className="mt-3 rounded-xl border border-slate-200 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Ежедневных событий пока нет —{' '}
            <Link href="/tasks" className="underline underline-offset-2">
              добавьте первое
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-3 space-y-3">{habitRows.map(renderHabit)}</ul>
        )}
      </section>

      <LevelBar level={level.level} percent={level.percent} seasonXp={sumXp(seasonEntries)} />

      {weightMetric ? (
        <WeightCard metric={weightMetric} values={weightValues} today={today} />
      ) : null}

      <details className="mt-8 rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-800">
        <summary className="cursor-pointer text-sm font-medium text-slate-700 dark:text-slate-200">
          План, сферы и уровни
        </summary>

        <PlanToday
          dayRows={dayRows}
          weekRows={weekPlanRows}
          goalTitle={goalTitle}
          hasGoals={liveGoals.length > 0}
        />

        <ul className="mt-8 space-y-3 pb-2">
          {activeSpheres.map((sphere) => (
            <SphereBar
              key={sphere.id}
              sphere={sphere}
              rawXp={totals.get(sphere.id) ?? 0}
            />
          ))}
        </ul>
      </details>

      {adhocTasks.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">
            Разовое
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Отмечается вручную, когда случилось.
          </p>

          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {adhocTasks.map((task) => (
              <AdhocButton
                key={task.id}
                task={task}
                sphere={sphereById.get(task.sphereId)}
                usedToday={adhocCounts.get(task.id) ?? 0}
              />
            ))}
          </ul>
        </section>
      ) : null}

      {!season ? (
        <p className="mt-8 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Нет активного сезона — отметки не сохранятся. Сезон создаётся при
          регистрации; если он пропал, это баг.
        </p>
      ) : null}
    </main>
  )
}
