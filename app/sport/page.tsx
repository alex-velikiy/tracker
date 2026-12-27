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
  lastHint,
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
  done: 'border-good bg-good text-on-accent',
  partial: 'border-emerald-500 text-emerald-700 dark:text-emerald-300',
  missed: 'border-line-strong text-faint line-through',
  today: 'border-accent text-ink',
  upcoming: 'border-line-strong text-ink-2',
  rest: 'border-dashed border-line text-faint',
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
    <main className="page">
      <Nav current="/sport" />

      <div className="mt-1 space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Спорт</h1>
        <p className="text-sm text-muted">
          Программа по дням недели. Вписывай, сколько сделал в подходе, и ставь галочку. В
          прошлый раз — подсказка, сколько было: попробуй хотя бы на один больше.
        </p>
      </div>

      {activeDays.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-line-strong px-4 py-6 text-sm text-ink-2">
          Программы пока нет. Впиши её ниже текстом — по дням недели, как в заметках.
        </p>
      ) : (
        <>
          <section className="mt-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-ink">
                {isToday ? 'Сегодня' : formatLongDate(date)}, {WEEKDAY_LONG[isoWeekday(date) - 1]}
                {workout && workout.exercises.length > 0 ? ` · ${workout.day.title}` : ''}
              </h2>
              <div className="flex items-center gap-1 text-xs">
                {previous >= earliest ? (
                  <Link
                    href={`/sport?date=${previous}`}
                    className="rounded-md px-2 py-1 text-muted hover:bg-sunken"
                  >
                    ← день назад
                  </Link>
                ) : null}
                {!isToday ? (
                  <Link
                    href={next >= today ? '/sport' : `/sport?date=${next}`}
                    className="rounded-md px-2 py-1 text-muted hover:bg-sunken"
                  >
                    {next >= today ? 'к сегодня →' : 'день вперёд →'}
                  </Link>
                ) : null}
              </div>
            </div>

            {!workout || workout.exercises.length === 0 ? (
              <p className="card mt-3 px-4 py-4 text-sm text-ink-2">
                {workout ? `${workout.day.title}. ` : 'По программе отдых. '}
                Прогулка или растяжка не помешают, но отдых — тоже часть роста.
              </p>
            ) : (
              <>
                <p className="mt-1 text-xs text-muted">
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
                        className="card p-3"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <p className="text-sm font-medium text-ink">
                            {exercise.name}
                          </p>
                          <p className="text-xs text-muted">
                            {exercise.sets > 1 ? `${exercise.sets} × ` : ''}
                            {exercise.target ?? ''}
                          </p>
                        </div>
                        {exercise.note ? (
                          <p className="mt-0.5 text-xs text-muted">
                            {exercise.note}
                          </p>
                        ) : null}
                        <div className="mt-3 flex flex-wrap gap-3">
                          {cells.map((cell) => {
                            const hint = lastHint(last, cell.setNo)
                            return (
                              <SetCell
                                key={`${exercise.id}-${cell.setNo}-${cell.value ?? ''}-${cell.weight ?? ''}-${cell.done}`}
                                exerciseId={exercise.id}
                                date={date}
                                setNo={cell.setNo}
                                value={cell.value}
                                weight={cell.weight}
                                done={cell.done}
                                lastWeight={hint.weight}
                                placeholder={hint.value === null ? undefined : String(hint.value)}
                              />
                            )
                          })}
                        </div>
                        {last ? (
                          <p className="mt-2 text-xs text-muted">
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
              <h2 className="font-semibold text-ink">Эта неделя</h2>
              <p className="text-xs text-muted">
                Тренировок: {trainedThisWeek} из {plannedThisWeek}
              </p>
            </div>
            <ul className="mt-3 grid grid-cols-7 gap-1.5">
              {week.map((day) => {
                const className = `flex flex-col items-center rounded-lg border px-1 py-2 text-xs ${STATE_STYLE[day.state]} ${
                  day.date === date ? 'ring-2 ring-accent ring-offset-1' : ''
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
        <h2 className="font-semibold text-ink">Программа</h2>
        <div className="card mt-3 p-4">
          <ProgramForm text={formatProgram(activeDays, activeExercises)} />
        </div>
      </section>
    </main>
  )
}
