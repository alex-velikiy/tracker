'use client'

import { useActionState, useOptimistic } from 'react'

import { clearDaily, markDaily } from '@/app/actions'
import { Icon } from '@/components/icons'
import { idleFormState } from '@/lib/actions/state'
import type { DayMark } from '@/lib/home/week'
import { pluralize } from '@/lib/format/plural'
import { isMarked, type DayStatus } from '@/lib/scoring/day'
import type { StreakInfo } from '@/lib/scoring/streak'
import type { Sphere, Task } from '@/lib/types/domain'
import { sphereColorVars } from '@/lib/ui/sphere-colors'

const MARK_TEXT: Record<DayMark['mark'], string> = {
  full: 'сделано',
  min: 'минимум',
  rest: 'отдых',
  missed: 'пропуск',
  none: 'нет отметки',
}

/** Последняя неделя точками: видно ритм, а не только длину серии. */
function WeekDots({ marks }: { marks: readonly DayMark[] }) {
  return (
    <span className="flex items-center gap-1" role="img" aria-label={`Последние дни: ${marks.map((day) => MARK_TEXT[day.mark]).join(', ')}`}>
      {marks.map((day) => (
        <span
          key={day.date}
          className={
            day.mark === 'full'
              ? 'sphere-bg size-2 rounded-full'
              : day.mark === 'min'
                ? 'sphere-bg size-2 rounded-full opacity-50'
                : day.mark === 'rest'
                  ? 'h-0.5 w-2 rounded-full bg-faint'
                  : 'size-2 rounded-full border border-line-strong'
          }
        />
      ))}
    </span>
  )
}

/**
 * Привычка одной строкой. Нажатие на строку — «сделал», ещё раз — снять.
 * «Минимум» — отдельная заметная кнопка рядом, а не мелкая ссылка: в плохой
 * день выбирают именно её (CLAUDE.md, 3.2).
 */
export function ChecklistRow({
  task,
  sphere,
  status,
  streak,
  rest,
  marks,
}: {
  task: Task
  sphere: Sphere | undefined
  status: DayStatus | undefined
  streak: StreakInfo
  rest: { limit: number; used: number; left: number }
  marks: readonly DayMark[]
}) {
  const [state, markAction, markPending] = useActionState(markDaily, idleFormState)
  const [clearState, clearAction, clearPending] = useActionState(clearDaily, idleFormState)
  // Отметка видна сразу по нажатию, не дожидаясь, пока сервер пересоберёт
  // главную. Если сервер ответит ошибкой, строка вернётся к прежнему виду.
  const [shown, setShown] = useOptimistic(status)
  const busy = markPending || clearPending

  function submit(formData: FormData) {
    const next = formData.get('status')
    if (next === 'full' || next === 'min') {
      setShown(next)
      markAction(formData)
    } else {
      setShown(undefined)
      clearAction(formData)
    }
  }

  const isFull = shown === 'full'
  const isMin = shown === 'min'
  const marked = isMarked(shown)
  const isRest = shown === 'rest'
  // Вчера пропуск, сегодня ещё не отмечено: подсказка строкой, без красной
  // карточки — после плохой недели весь экран не должен кричать.
  const atRisk = !marked && !isRest && shown !== 'missed' && streak.missedInRow > 0
  const shownMarks = marks.map((day, index) =>
    index === marks.length - 1
      ? { ...day, mark: shown === undefined || shown === 'cleared' ? ('none' as const) : shown }
      : day,
  )
  const error =
    state.status === 'error' ? state.message : clearState.status === 'error' ? clearState.message : undefined

  return (
    <li className="px-2 py-1" style={sphereColorVars(sphere?.color ?? '#64748b')}>
      <div className="flex items-center gap-2">
        <form action={submit} className="min-w-0 flex-1">
          <input type="hidden" name="taskId" value={task.id} />
          <input type="hidden" name="status" value={marked ? 'clear' : 'full'} />
          <button
            type="submit"
            disabled={busy}
            aria-pressed={marked}
            aria-label={`${task.title}: ${isFull ? 'сделано, снять отметку' : isMin ? 'минимум, снять отметку' : 'отметить сделанным'}`}
            className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors hover:bg-sunken"
          >
            <span
              key={String(marked)}
              className={`grid size-11 shrink-0 place-items-center rounded-full ${
                isFull
                  ? 'mark-pop sphere-bg text-white'
                  : isMin
                    ? 'mark-pop sphere-soft sphere-text'
                    : 'border-2 border-line-strong text-transparent'
              }`}
            >
              <Icon name="check" className="size-6" />
            </span>

            <span className="min-w-0 flex-1">
              <span className={`block leading-snug font-semibold ${marked ? 'text-ink-2' : 'text-ink'}`}>{task.title}</span>
              {task.notes ? <span className="mt-0.5 block truncate text-xs text-muted">{task.notes}</span> : null}
              <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                <WeekDots marks={shownMarks} />
                {streak.streak > 1 ? (
                  <span className="flex items-center gap-1 tabular-nums">
                    <Icon name="flame" className="size-3.5" />
                    {pluralize(streak.streak, 'день', 'дня', 'дней')}
                  </span>
                ) : null}
                {rest.limit > 0 && !marked && streak.missedInRow === 0 ? (
                  <span>{rest.left > 0 ? `отдых: ещё ${rest.left}` : 'отдых на неделе уже был'}</span>
                ) : null}
              </span>
              {atRisk ? (
                <span className="mt-1 block text-xs font-medium text-warn">
                  {streak.missedInRow === 1 ? 'Вчера не вышло. ' : 'Можно вернуться сегодня. '}
                  {task.xpMin !== null ? 'Хватит и минимума' : 'Одного раза хватит'}
                </span>
              ) : null}
            </span>
          </button>
        </form>

        {isRest ? (
          <span className="mr-2 shrink-0 text-xs text-muted">отдых</span>
        ) : task.xpMin !== null && !isFull ? (
          <form action={submit} className="shrink-0">
            <input type="hidden" name="taskId" value={task.id} />
            <input type="hidden" name="status" value={isMin ? 'clear' : 'min'} />
            <button
              type="submit"
              disabled={busy}
              aria-pressed={isMin}
              aria-label={`${task.title}: минимум`}
              className={`rounded-full px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                isMin ? 'sphere-soft text-ink' : 'bg-sunken text-ink-2 hover:bg-line'
              }`}
            >
              Минимум +{task.xpMin}
            </button>
          </form>
        ) : (
          <span className={`mr-2 shrink-0 text-xs font-semibold tabular-nums ${isFull ? 'text-good' : 'text-muted'}`}>
            +{task.xpFull}
          </span>
        )}
      </div>

      {error ? (
        <p role="alert" className="px-3 pb-1 text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}
    </li>
  )
}
