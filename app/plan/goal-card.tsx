'use client'

import { useState, type ReactNode } from 'react'

import { archiveGoal, createGoal, toggleGoalDone, updateGoal } from '@/app/plan/actions'
import { GoalForm, type MetricOption } from '@/app/plan/goal-form'
import type { Goal } from '@/lib/types/domain'

const textButtonClass =
  'rounded-lg px-2 py-1 text-xs text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'

/**
 * Карточка цели: зачем, срок, прогресс по показателю и шаги этой недели.
 * Строки прогресса считаются на сервере и приходят готовым текстом.
 */
export function GoalCard({
  goal,
  deadline,
  progress,
  progressPercent,
  metrics,
  children,
}: {
  goal: Goal
  deadline: string | null
  progress: string | null
  progressPercent: number | null
  metrics: readonly MetricOption[]
  children?: ReactNode
}) {
  const [isEditing, setIsEditing] = useState(false)
  const done = goal.doneOn !== null

  return (
    <li className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p
            className={`font-medium ${
              done ? 'text-slate-400 line-through dark:text-slate-500' : 'text-slate-900 dark:text-slate-50'
            }`}
          >
            {goal.title}
          </p>
          {goal.why ? (
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{goal.why}</p>
          ) : null}
          {deadline || progress ? (
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              {[progress, deadline].filter(Boolean).join(' · ')}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center">
          <form action={toggleGoalDone}>
            <input type="hidden" name="id" value={goal.id} />
            <button type="submit" className={textButtonClass}>
              {done ? 'Вернуть в работу' : 'Достигнута'}
            </button>
          </form>
          <button type="button" onClick={() => setIsEditing((value) => !value)} className={textButtonClass}>
            {isEditing ? 'Свернуть' : 'Изменить'}
          </button>
        </div>
      </div>

      {progressPercent !== null ? (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-emerald-500"
            style={{ width: `${Math.round(progressPercent)}%` }}
          />
        </div>
      ) : null}

      {isEditing ? (
        <div className="mt-3 space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
          <GoalForm
            action={updateGoal}
            goal={goal}
            metrics={metrics}
            submitLabel="Сохранить"
            onSuccess={() => setIsEditing(false)}
            onCancel={() => setIsEditing(false)}
          />
          <form action={archiveGoal}>
            <input type="hidden" name="id" value={goal.id} />
            <button type="submit" className={textButtonClass}>
              Убрать цель в архив
            </button>
          </form>
        </div>
      ) : null}

      {children ? <div className="mt-3 space-y-2">{children}</div> : null}
    </li>
  )
}

export function AddGoal({ metrics }: { metrics: readonly MetricOption[] }) {
  const [isOpen, setIsOpen] = useState(false)

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="w-full rounded-xl border border-dashed border-slate-300 px-4 py-2.5 text-left text-sm text-slate-600 transition-colors hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-900"
      >
        + Цель
      </button>
    )
  }

  return (
    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h3 className="mb-4 text-sm font-medium text-slate-900 dark:text-slate-100">Новая цель</h3>
      <GoalForm
        action={createGoal}
        metrics={metrics}
        submitLabel="Добавить"
        onSuccess={() => setIsOpen(false)}
        onCancel={() => setIsOpen(false)}
      />
    </div>
  )
}
