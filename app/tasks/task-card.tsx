'use client'

import { useState } from 'react'

import { archiveTask, updateTask } from '@/app/tasks/actions'
import { TaskForm } from '@/app/tasks/task-form'
import type { Sphere, Task } from '@/lib/types/domain'

const textButtonClass =
  'rounded-xl px-2 py-1 text-sm text-ink-2 transition-colors hover:bg-sunken'

/** Короткая сводка весов — то, что нужно видеть, не открывая форму. */
function summary(task: Task): string {
  if (task.kind === 'adhoc') {
    const value = `${task.xpValue! > 0 ? '+' : ''}${task.xpValue} XP`
    return task.dailyCap ? `${value} · не чаще ${task.dailyCap} раз в день` : value
  }

  const parts = [`+${task.xpFull}`]
  if (task.xpMin !== null) parts.push(`мин. +${task.xpMin}`)
  parts.push(`пропуск ${task.xpMiss}`)
  if (task.restDaysPerWeek > 0) parts.push(`rest ${task.restDaysPerWeek}/нед`)

  return parts.join(' · ')
}

export function TaskCard({ task, spheres }: { task: Task; spheres: Sphere[] }) {
  const [isEditing, setIsEditing] = useState(false)

  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-medium text-ink">
            {task.title}
            <span className="rounded-full bg-sunken px-2 py-0.5 text-xs font-normal text-ink-2">
              {task.kind === 'daily' ? 'ежедневная' : 'разовое'}
            </span>
          </p>
          <p className="mt-1 text-xs text-muted">
            {summary(task)}
          </p>
          {task.notes ? (
            <p className="mt-1 text-xs text-muted">
              {task.notes}
            </p>
          ) : null}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsEditing((value) => !value)}
            className={textButtonClass}
          >
            {isEditing ? 'Свернуть' : 'Изменить'}
          </button>

          <form
            action={archiveTask}
            onSubmit={(event) => {
              if (!window.confirm(`Архивировать «${task.title}»?`)) {
                event.preventDefault()
              }
            }}
          >
            <input type="hidden" name="id" value={task.id} />
            <button type="submit" className={textButtonClass}>
              В архив
            </button>
          </form>
        </div>
      </div>

      {isEditing ? (
        <div className="mt-4 border-t border-line pt-4">
          <TaskForm
            action={updateTask}
            spheres={spheres}
            task={task}
            submitLabel="Сохранить"
            onSuccess={() => setIsEditing(false)}
            onCancel={() => setIsEditing(false)}
          />
        </div>
      ) : null}
    </li>
  )
}
