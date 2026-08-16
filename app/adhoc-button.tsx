'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'

import { markAdhoc } from '@/app/actions'
import { idleFormState } from '@/lib/actions/state'
import type { Sphere, Task } from '@/lib/types/domain'

function Trigger({
  task,
  usedToday,
  isExhausted,
}: {
  task: Task
  usedToday: number
  isExhausted: boolean
}) {
  const { pending } = useFormStatus()
  const isPositive = (task.xpValue ?? 0) > 0

  return (
    <button
      type="submit"
      disabled={pending || isExhausted}
      className={`w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        isPositive
          ? 'border-slate-300 text-slate-700 hover:border-emerald-500 hover:bg-emerald-50 dark:border-slate-700 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:bg-emerald-950'
          : 'border-slate-300 text-slate-700 hover:border-rose-500 hover:bg-rose-50 dark:border-slate-700 dark:text-slate-200 dark:hover:border-rose-500 dark:hover:bg-rose-950'
      }`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="truncate">{task.title}</span>
        <span
          className={`shrink-0 text-xs font-medium ${
            isPositive
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-rose-700 dark:text-rose-400'
          }`}
        >
          {isPositive ? '+' : ''}
          {task.xpValue}
        </span>
      </span>

      {task.dailyCap !== null || usedToday > 0 ? (
        <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
          сегодня: {usedToday}
          {task.dailyCap !== null ? ` из ${task.dailyCap}` : ''}
        </span>
      ) : null}
    </button>
  )
}

export function AdhocButton({
  task,
  sphere,
  usedToday,
}: {
  task: Task
  sphere: Sphere | undefined
  usedToday: number
}) {
  const [state, formAction] = useActionState(markAdhoc, idleFormState)
  const isExhausted = task.dailyCap !== null && usedToday >= task.dailyCap

  return (
    <li>
      <form action={formAction}>
        <input type="hidden" name="taskId" value={task.id} />
        <Trigger task={task} usedToday={usedToday} isExhausted={isExhausted} />
      </form>

      <p className="sr-only">{sphere?.name}</p>

      {state.status === 'error' ? (
        <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
          {state.message}
        </p>
      ) : null}
    </li>
  )
}
