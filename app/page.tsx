import Link from 'next/link'

import { AdhocButton } from '@/app/adhoc-button'
import { ChecklistRow } from '@/app/checklist-row'
import { FocusCard } from '@/app/focus-card'
import { PlanToday } from '@/app/plan/plan-today'
import { SphereGrid } from '@/app/sphere-grid'
import { SportToday } from '@/app/sport/sport-today'
import { TodayHero } from '@/app/today-hero'
import { WeightCard } from '@/app/weight-card'
import { Icon } from '@/components/icons'
import { Nav } from '@/components/nav'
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
import { recentMarks, weekDays } from '@/lib/home/week'
import { todayRows, weekRows } from '@/lib/plan/view'
import { reviewReminder, weekFocus } from '@/lib/review/summary'
import { dayStatusByTask, isMarked, xpForDate } from '@/lib/scoring/day'
import { activeEventCount } from '@/lib/scoring/events'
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
function ClosingNotice({ closing, className }: { closing: ClosingResult | null; className: string }) {
  if (closing === null) return null

  if (!closing.ok) {
    return (
      <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">
        Не удалось закрыть прошлые дни: {closing.message}. Отмечаться можно, они
        закроются при следующей загрузке.
      </p>
    )
  }

  if (closing.daysClosed === 0 || closing.inserted === 0) return null

  const partial = closing.inserted !== closing.missedCount + closing.restCount

  return (
    <div className={className}>
      <p className="font-medium text-ink">Сегодня считается с чистого листа</p>
      <p className="mt-0.5 text-xs text-muted">
        {partial
          ? 'Прошлые дни уже закрыло другое устройство, повторно ничего не начислено.'
          : [
              `Закрыто дней: ${closing.daysClosed}`,
              `без отметки: ${closing.missedCount}${closing.xpLost !== 0 ? ` (${closing.xpLost} XP)` : ''}`,
              closing.restCount > 0 ? `отдых: ${closing.restCount}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
      </p>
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
        marks={recentMarks({
          statuses: dayStatuses,
          taskId: row.task.id,
          createdDate: row.task.createdDate,
          today,
          count: 7,
        })}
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
      <main className="page">
        <Nav current="/" />
        <div className="card mt-2 px-4 py-10 text-center">
          <p className="font-semibold text-ink">Здесь будет твой день</p>
          <p className="mt-2 text-sm text-ink-2">
            Начни со{' '}
            <Link href="/spheres" className="font-medium text-accent underline underline-offset-2">
              сфер
            </Link>
            , потом заведи{' '}
            <Link href="/tasks" className="font-medium text-accent underline underline-offset-2">
              привычки и события
            </Link>
            .
          </p>
        </div>
      </main>
    )
  }

  const notice = 'card px-4 py-3 text-sm text-ink-2'

  return (
    <main className="page page-wide">
      <Nav current="/" />

      {/* Отступы — внутри: на самом main они сдвинули бы закреплённую панель */}
      <div className="space-y-4">
      <TodayHero
        week={weekDays({ statuses: dayStatuses, tasks: dailyTasks, today })}
        done={markedCount}
        total={dailyTasks.length}
        todayXp={todayXp}
        level={level.level}
        levelPercent={level.percent}
        seasonXp={sumXp(seasonEntries)}
        perfect={perfect}
      />

      {!season ? (
        <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">
          Нет активного сезона — отметки не сохранятся. Сезон создаётся при
          регистрации; если он пропал, это баг.
        </p>
      ) : null}

      <ClosingNotice closing={closing} className={notice} />

      {seasonIsOver ? (
        <p className={notice}>
          Срок сезона вышел. Отмечаться можно и дальше —{' '}
          <Link href="/season" className="font-medium text-accent underline underline-offset-2">
            подведи итоги
          </Link>
          , когда будет настроение.
        </p>
      ) : null}

      {reminder !== null ? (
        <Link
          href="/review"
          className="flex items-center gap-3 rounded-2xl bg-accent-soft px-4 py-3 text-sm font-medium text-accent"
        >
          <Icon name="review" />
          <span className="min-w-0 flex-1">
            {reminder === 'this-week'
              ? 'Воскресенье: разбери неделю и запиши шаги на следующую'
              : 'Прошлая неделя ещё не разобрана, это пять минут'}
          </span>
          <Icon name="arrow" />
        </Link>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <div className="min-w-0 space-y-4">
          <FocusCard
            item={mainTask}
            goalTitle={mainTask?.goalId ? goalTitle.get(mainTask.goalId) : undefined}
            hasGoals={liveGoals.length > 0}
            weekFocus={focusOfWeek}
          />

          <section className="card pt-4 pb-2">
            <div className="flex items-baseline justify-between gap-2 px-4 pb-1">
              <h2 className="font-semibold text-ink">Привычки</h2>
              <Link href="/tasks" className="text-xs text-muted underline-offset-2 hover:underline">
                настроить
              </Link>
            </div>
            {dailyTasks.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted">
                Ежедневных привычек пока нет —{' '}
                <Link href="/tasks" className="font-medium text-accent underline underline-offset-2">
                  добавь первую
                </Link>
                .
              </p>
            ) : (
              <ul>{habitRows.map(renderHabit)}</ul>
            )}
          </section>

          {adhocTasks.length > 0 ? (
            <section>
              <h2 className="px-1 font-semibold text-ink">Случилось сегодня</h2>
              <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {adhocTasks.map((task) => (
                  <AdhocButton
                    key={task.id}
                    task={task}
                    sphere={sphereById.get(task.sphereId)}
                    usedToday={activeEventCount(entries, task.id, today)}
                  />
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <div className="min-w-0 space-y-4">
          <SportToday
            hasProgram={program.days.some((day) => day.archivedAt === null)}
            workout={workout}
            progress={workoutProgress(workout, workoutSets, today)}
          />

          <PlanToday
            dayRows={dayRows}
            weekRows={weekPlanRows}
            goalTitle={goalTitle}
            hasGoals={liveGoals.length > 0}
          />

          {weightMetric ? (
            <WeightCard metric={weightMetric} values={weightValues} today={today} />
          ) : null}

          <SphereGrid spheres={activeSpheres} totals={totals} />
        </div>
      </div>
      </div>
    </main>
  )
}
