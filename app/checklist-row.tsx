'use client'

import { useActionState, useOptimistic } from 'react'
import { useFormStatus } from 'react-dom'

import { clearDaily, markDaily } from '@/app/actions'
import { idleFormState } from '@/lib/actions/state'
import { pluralize } from '@/lib/format/plural'
import { isMarked, type DayStatus } from '@/lib/scoring/day'
import type { StreakInfo } from '@/lib/scoring/streak'
import type { Sphere, Task } from '@/lib/types/domain'
import { sphereColorVars } from '@/lib/ui/sphere-colors'

function ClearButton({ busy }: { busy: boolean }) {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      disabled={pending || busy}
      className="rounded-lg px-2.5 py-2.5 text-sm text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-60 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
    >
      Снять
    </button>
  )
}

function MarkButton({
  label,
  detail,
  isActive,
  tone,
  busy,
}: {
  label: string
  detail: string
  isActive: boolean
  tone: 'full' | 'min'
  busy: boolean
}) {
  const { pending } = useFormStatus()

  const activeStyles =
    tone === 'full'
      ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-slate-950'
      : 'border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950'

  const idleStyles =
    'border-slate-300 text-slate-700 hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800'

  return (
    <button
      type="submit"
      disabled={pending || busy}
      aria-pressed={isActive}
      className={`flex-1 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors disabled:opacity-60 ${
        isActive ? activeStyles : idleStyles
      }`}
    >
      {label}
      <span className="ml-1.5 text-xs font-normal opacity-80">{detail}</span>
    </button>
  )
}

export function ChecklistRow({
  task,
  sphere,
  status,
  streak,
  rest,
}: {
  task: Task
  sphere: Sphere | undefined
  status: DayStatus | undefined
  streak: StreakInfo
  rest: { limit: number; used: number; left: number }
}) {
  const [state, markAction, markPending] = useActionState(markDaily, idleFormState)
  const [clearState, clearAction, clearPending] = useActionState(clearDaily, idleFormState)
  // Отметка видна сразу по нажатию, не дожидаясь, пока сервер пересоберёт
  // главную. Если сервер ответит ошибкой, строка вернётся к прежнему виду.
  const [shown, setShown] = useOptimistic(status)
  const busy = markPending || clearPending

  function mark(formData: FormData) {
    const next = formData.get('status')
    if (next === 'full' || next === 'min') setShown(next)
    markAction(formData)
  }

  function clear(formData: FormData) {
    setShown(undefined)
    clearAction(formData)
  }

  const isMissed = shown === 'missed'
  // Вчера пропуск, сегодня ещё не отмечено — подсвечиваем карточку.
  const atRisk = !isMarked(shown) && shown !== 'missed' && shown !== 'rest' && streak.missedInRow > 0
  const isRest = shown === 'rest'
  const error =
    state.status === 'error'
      ? state.message
      : clearState.status === 'error'
        ? clearState.message
        : undefined

  return (
    <li
      className={`rounded-xl border p-4 ${
        atRisk
          ? 'border-red-300 bg-red-50/40 dark:border-red-900 dark:bg-red-950/30'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          style={sphereColorVars(sphere?.color ?? '#64748b')}
          className="sphere-bg mt-1.5 size-2.5 shrink-0 rounded-full"
        />
        <div className="min-w-0 flex-1">
          <p className="font-medium text-slate-900 dark:text-slate-50">{task.title}</p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {sphere?.name}
            {task.notes ? ` · ${task.notes}` : ''}
          </p>

          {streak.streak > 0 || rest.limit > 0 ? (
            <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
              {streak.streak > 0 ? (
                <span className="text-slate-600 dark:text-slate-300">
                  {pluralize(streak.streak, 'день', 'дня', 'дней')} подряд
                </span>
              ) : null}

              {rest.limit > 0 ? (
                <span
                  className={
                    rest.left === 0
                      ? 'text-slate-400 dark:text-slate-500'
                      : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  {rest.left === 0
                    ? `rest-дни на неделе кончились (${rest.used} из ${rest.limit})`
                    : `rest: осталось ${rest.left} из ${rest.limit}`}
                </span>
              ) : null}
            </p>
          ) : null}
          {atRisk ? (
            <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
              {streak.missedInRow === 1
                ? `Вчера пропуск — сегодня не пропускай${task.xpMin !== null ? ', хватит и минимума' : ''}`
                : `Пропусков подряд: ${streak.missedInRow}. Начни заново${task.xpMin !== null ? ' с минимума' : ''}`}
            </p>
          ) : null}
        </div>

        {isMissed ? (
          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            пропуск {task.xpMiss}
          </span>
        ) : isRest ? (
          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            rest-день
          </span>
        ) : null}
      </div>

      <div className="mt-3 flex gap-2">
        <form action={mark} className="flex flex-1">
          <input type="hidden" name="taskId" value={task.id} />
          <input type="hidden" name="status" value="full" />
          <MarkButton
            label="Сделал"
            detail={`+${task.xpFull}`}
            isActive={shown === 'full'}
            tone="full"
            busy={busy}
          />
        </form>

        {task.xpMin !== null ? (
          <form action={mark} className="flex flex-1">
            <input type="hidden" name="taskId" value={task.id} />
            <input type="hidden" name="status" value="min" />
            <MarkButton
              label="Минимум"
              detail={`+${task.xpMin}`}
              isActive={shown === 'min'}
              tone="min"
              busy={busy}
            />
          </form>
        ) : null}

        {isMarked(shown) ? (
          <form action={clear}>
            <input type="hidden" name="taskId" value={task.id} />
            <ClearButton busy={busy} />
          </form>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}
    </li>
  )
}
