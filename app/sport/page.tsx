import type { Metadata } from 'next'
import Link from 'next/link'

import { ProgramForm } from '@/app/sport/program-form'
import { SetCell } from '@/app/sport/set-cell'
import { Nav } from '@/components/nav'
import { addDaysToDate, currentDate, startOfIsoWeek } from '@/lib/dates/day'
import { getUserSettings } from '@/lib/db/spheres'
import { listWorkoutProgram, listWorkoutSetsFrom } from '@/lib/db/training'
import { formatLongDate } from '@/lib/format/date'
import { requireUser } from '@/lib/supabase/auth'
import { formatProgram, WEEKDAY_LONG, WEEKDAY_SHORT } from '@/lib/training/program'
import {
  formatSetResults,
  isoWeekday,
  lastResult,
  setCells,
  weekSummary,
  workoutFor,
  workoutProgress,
  type WeekDayState,
} from '@/lib/training/today'
import { isoDateSchema } from '@/lib/types/domain'
import { SET_EDIT_DAYS } from '@/lib/validation/training'

export const metadata: Metadata = {
  title: 'Спорт — Tracker',
}

/** История для «в прошлый раз»: два месяца хватает с запасом. */
const HISTORY_DAYS = 60

const STATE_STYLE: Record<WeekDayState, string> = {
  done: 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-slate-950',
  partial: 'border-emerald-500 text-emerald-700 dark:text-emerald-300',
  missed: 'border-slate-300 text-slate-400 line-through dark:border-slate-700 dark:text-slate-500',
  today: 'border-slate-900 text-slate-900 dark:border-slate-100 dark:text-slate-100',
  upcoming: 'border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-300',
  rest: 'border-dashed border-slate-200 text-slate-400 dark:border-slate-800 dark:text-slate-600',
}

const STATE_LABEL: Record<WeekDayState, string> = {
  done: 'сделано',
  partial: 'частично',
  missed: 'пропуск',
  today: 'сегодня',
  upcoming: 'впереди',
  rest: 'отдых',
}

export default async function SportPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  await requireUser()
  const { date: requested } = await searchParams

  const settings = await getUserSettings()
  const today = currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)
  const earliest = addDaysToDate(today, -SET_EDIT_DAYS)
  const parsedDate = isoDateSchema.safeParse(requested)
  const date =
    parsedDate.success && parsedDate.data <= today && parsedDate.data >= earliest
      ? parsedDate.data
      : today

  const historyStart = addDaysToDate(
    date < startOfIsoWeek(today) ? date : startOfIsoWeek(today),
    -HISTORY_DAYS,
  )
  const [{ days, exercises }, sets] = await Promise.all([
    listWorkoutProgram(),
    listWorkoutSetsFrom(historyStart),
  ])

  const activeDays = days.filter((day) => day.archivedAt === null)
  const activeExercises = exercises.filter((exercise) => exercise.archivedAt === null)
  const workout = workoutFor(date, days, exercises)
  const progress = workoutProgress(workout, sets, date)
  const week = weekSummary(today, days, exercises, sets)
  const trainedThisWeek = week.filter((day) => day.state === 'done' || day.state === 'partial').length
  const plannedThisWeek = week.filter((day) => day.state !== 'rest').length
  const isToday = date === today
  const previous = addDaysToDate(date, -1)
  const next = addDaysToDate(date, 1)

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/sport" />

      <div className="mt-8 space-y-2">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">Спорт</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Программа по дням недели. Вписывай, сколько сделал в подходе, и ставь галочку. В
          прошлый раз — подсказка, сколько было: попробуй хотя бы на один больше.
        </p>
      </div>

      {activeDays.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-slate-300 px-4 py-6 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
          Программы пока нет. Впиши её ниже текстом — по дням недели, как в заметках.
        </p>
      ) : (
        <>
          <section className="mt-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {isToday ? 'Сегодня' : formatLongDate(date)}, {WEEKDAY_LONG[isoWeekday(date) - 1]}
                {workout && workout.exercises.length > 0 ? ` · ${workout.day.title}` : ''}
              </h2>
              <div className="flex items-center gap-1 text-xs">
                {previous >= earliest ? (
                  <Link
                    href={`/sport?date=${previous}`}
                    className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    ← день назад
                  </Link>
                ) : null}
                {!isToday ? (
                  <Link
                    href={next >= today ? '/sport' : `/sport?date=${next}`}
                    className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    {next >= today ? 'к сегодня →' : 'день вперёд →'}
                  </Link>
                ) : null}
              </div>
            </div>

            {!workout || workout.exercises.length === 0 ? (
              <p className="mt-3 rounded-xl border border-slate-200 px-4 py-4 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-300">
                {workout ? `${workout.day.title}. ` : 'По программе отдых. '}
                Прогулка или растяжка не помешают, но отдых — тоже часть роста.
              </p>
            ) : (
              <>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Подходов отмечено: {progress.done} из {progress.total}
                  {progress.total > 0 && progress.done === progress.total ? ' — тренировка сделана' : ''}
                </p>
                <ul className="mt-3 space-y-3">
                  {workout.exercises.map((exercise) => {
                    const cells = setCells(exercise, sets, date)
                    const last = lastResult(exercise, exercises, sets, date)
                    return (
                      <li
                        key={exercise.id}
                        className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-50">
                            {exercise.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {exercise.sets > 1 ? `${exercise.sets} × ` : ''}
                            {exercise.target ?? ''}
                          </p>
                        </div>
                        {exercise.note ? (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {exercise.note}
                          </p>
                        ) : null}
                        <div className="mt-3 flex flex-wrap gap-3">
                          {cells.map((cell) => (
                            <SetCell
                              key={`${exercise.id}-${cell.setNo}-${cell.value ?? ''}-${cell.weight ?? ''}-${cell.done}`}
                              exerciseId={exercise.id}
                              date={date}
                              setNo={cell.setNo}
                              value={cell.value}
                              weight={cell.weight}
                              done={cell.done}
                              weightPlaceholder={
                                last?.weights[cell.setNo - 1] != null
                                  ? String(last.weights[cell.setNo - 1])
                                  : undefined
                              }
                              placeholder={
                                last?.values[cell.setNo - 1] != null
                                  ? String(last.values[cell.setNo - 1])
                                  : undefined
                              }
                            />
                          ))}
                        </div>
                        {last ? (
                          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                            В прошлый раз ({formatLongDate(last.date)}): {formatSetResults(last.values, last.weights)}
                          </p>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              </>
            )}
          </section>

          <section className="mt-8">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">Эта неделя</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Тренировок: {trainedThisWeek} из {plannedThisWeek}
              </p>
            </div>
            <ul className="mt-3 grid grid-cols-7 gap-1.5">
              {week.map((day) => {
                const className = `flex flex-col items-center rounded-lg border px-1 py-2 text-xs ${STATE_STYLE[day.state]} ${
                  day.date === date ? 'ring-2 ring-slate-400 ring-offset-1 dark:ring-offset-slate-950' : ''
                }`
                const title = `${WEEKDAY_LONG[day.weekday - 1]}: ${day.title ?? 'отдых'}, ${STATE_LABEL[day.state]}`
                const content = (
                  <>
                    <span className="font-medium">{WEEKDAY_SHORT[day.weekday - 1]}</span>
                    <span className="mt-0.5 text-[10px]">{STATE_LABEL[day.state]}</span>
                  </>
                )
                const canOpen = day.date <= today && day.date >= earliest
                return (
                  <li key={day.date}>
                    {canOpen ? (
                      <Link
                        href={day.date === today ? '/sport' : `/sport?date=${day.date}`}
                        title={title}
                        className={className}
                      >
                        {content}
                      </Link>
                    ) : (
                      <span title={title} className={className}>
                        {content}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        </>
      )}

      <section className="mt-10">
        <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">Программа</h2>
        <div className="mt-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <ProgramForm text={formatProgram(activeDays, activeExercises)} />
        </div>
      </section>
    </main>
  )
}
