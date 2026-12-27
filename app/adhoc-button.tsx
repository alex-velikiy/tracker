'use client'

import { useActionState } from 'react'

import { markAdhoc, undoAdhoc } from '@/app/actions'
import { Icon } from '@/components/icons'
import { idleFormState } from '@/lib/actions/state'
import { formatDelta } from '@/lib/format/status'
import type { Sphere, Task } from '@/lib/types/domain'

/**
 * Разовое событие: нажал — записано. Рядом тихая отмена на случай промаха:
 * без неё лишний минус оставался в журнале навсегда.
 */
export function AdhocButton({
  task,
  sphere,
  usedToday,
}: {
  task: Task
  sphere: Sphere | undefined
  usedToday: number
}) {
  const [state, markAction, marking] = useActionState(markAdhoc, idleFormState)
  const [undoState, undoAction, undoing] = useActionState(undoAdhoc, idleFormState)
  const busy = marking || undoing
  const isExhausted = task.dailyCap !== null && usedToday >= task.dailyCap
  const isPositive = (task.xpValue ?? 0) > 0
  const error =
    state.status === 'error' ? state.message : undoState.status === 'error' ? undoState.message : undefined

  return (
    <li className="card flex flex-col justify-center">
      <div className="flex items-stretch">
        <form action={markAction} className="min-w-0 flex-1">
          <input type="hidden" name="taskId" value={task.id} />
          <button
            type="submit"
            disabled={busy || isExhausted}
            className="flex h-full min-h-14 w-full items-center gap-3 rounded-[1.25rem] px-3.5 py-2.5 text-left transition-colors hover:bg-sunken disabled:cursor-not-allowed disabled:hover:bg-transparent"
          >
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                isPositive ? 'bg-good-soft text-good' : 'bg-warn-soft text-warn'
              }`}
            >
              {formatDelta(task.xpValue ?? 0)}
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block text-sm leading-snug ${isExhausted ? 'text-muted' : 'text-ink'}`}>{task.title}</span>
              {usedToday > 0 ? (
                <span className="block text-xs text-muted">
                  сегодня {usedToday}
                  {task.dailyCap !== null ? ` из ${task.dailyCap}` : ''}
                </span>
              ) : null}
            </span>
          </button>
        </form>

        {usedToday > 0 ? (
          <form action={undoAction} className="flex shrink-0">
            <input type="hidden" name="taskId" value={task.id} />
            <button
              type="submit"
              disabled={busy}
              aria-label={`Отменить последнюю запись: ${task.title}`}
              className="px-3.5 text-muted transition-colors hover:text-ink disabled:opacity-50"
            >
              <Icon name="undo" />
            </button>
          </form>
        ) : null}
      </div>

      <p className="sr-only">{sphere?.name}</p>
      {error ? (
        <p role="alert" className="px-3.5 pb-2 text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}
    </li>
  )
}
