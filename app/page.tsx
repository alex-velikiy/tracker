import Link from 'next/link'

import { AdhocButton } from '@/app/adhoc-button'
import { ChecklistRow } from '@/app/checklist-row'
import { Nav } from '@/components/nav'
import { addDaysToDate, currentDate } from '@/lib/dates/day'
import { closeDaysIfNeeded, type ClosingResult } from '@/lib/db/day-closing'
import { getActiveSeason, listEntriesFrom } from '@/lib/db/entries'
import { getUserSettings, listSpheres, splitByArchived } from '@/lib/db/spheres'
import { listTasks } from '@/lib/db/tasks'
import { adhocCountByTask, dayStatusByTask, isMarked, xpForDate } from '@/lib/scoring/day'
import { seasonBounds } from '@/lib/scoring/season'
import {
  currentStreak,
  restDaysLeft,
  statusByTaskAndDate,
} from '@/lib/scoring/streak'
import { sphereProgress, xpBySphere } from '@/lib/scoring/xp'
import { requireUser } from '@/lib/supabase/auth'
import { sphereColorVars } from '@/lib/ui/sphere-colors'
import type { Sphere } from '@/lib/types/domain'

/**
 * Насколько глубоко грузим журнал для серий. Сезон обычно короче, но серия —
 * это про поведение, а не про счёт, и на границе сезона она не обрывается.
 */
const STREAK_WINDOW_DAYS = 200

function SphereBar({ sphere, rawXp }: { sphere: Sphere; rawXp: number }) {
  const progress = sphereProgress({
    rawXp,
    hpFloor: sphere.hpFloor,
    xpPerLevel: sphere.xpPerLevel,
    levelGrowthPercent: sphere.levelGrowthPercent,
  })
  const isNegative = progress.displayXp < 0

  return (
    <li className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden
            style={sphereColorVars(sphere.color)}
            className="sphere-bg size-2.5 shrink-0 rounded-full"
          />
          <span className="truncate font-medium text-slate-900 dark:text-slate-50">
            {sphere.name}
          </span>
          <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
            ур. {progress.level}
          </span>
        </span>

        <span
          className={`shrink-0 text-xs tabular-nums ${
            isNegative
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {isNegative
            ? `${progress.displayXp} XP`
            : `${progress.intoLevel} / ${progress.levelSize} XP`}
        </span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className="sphere-bg h-full rounded-full transition-[width]"
          style={{
            width: `${isNegative ? 0 : progress.percent}%`,
            ...sphereColorVars(sphere.color),
          }}
        />
      </div>

      {progress.isAtFloor ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Достигнут пол — ниже не опустится. Одной хорошей недели хватит, чтобы
          выбраться.
        </p>
      ) : null}
    </li>
  )
}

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

  const entries = season ? await listEntriesFrom(windowStart) : []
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

      <ul className="mt-6 space-y-3">
        {activeSpheres.map((sphere) => (
          <SphereBar
            key={sphere.id}
            sphere={sphere}
            rawXp={totals.get(sphere.id) ?? 0}
          />
        ))}
      </ul>

      <section className="mt-8">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">
            Сегодня
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {dailyTasks.length > 0 ? `${markedCount} из ${dailyTasks.length} · ` : ''}
            {todayXp > 0 ? '+' : ''}
            {todayXp} XP
          </p>
        </div>

        {dailyTasks.length === 0 ? (
          <p className="mt-3 rounded-xl border border-slate-200 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Ежедневных событий пока нет —{' '}
            <Link href="/tasks" className="underline underline-offset-2">
              добавьте первое
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {dailyTasks.map((task) => (
              <ChecklistRow
                key={task.id}
                task={task}
                sphere={sphereById.get(task.sphereId)}
                status={statuses.get(task.id)}
                streak={currentStreak({
                  statuses: dayStatuses,
                  taskId: task.id,
                  today,
                  createdDate: task.createdDate,
                })}
                rest={restDaysLeft({
                  entries,
                  taskId: task.id,
                  restDaysPerWeek: task.restDaysPerWeek,
                  today,
                })}
              />
            ))}
          </ul>
        )}
      </section>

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
