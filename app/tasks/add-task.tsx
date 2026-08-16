'use client'

import { useState } from 'react'

import { createTask } from '@/app/tasks/actions'
import { TaskForm } from '@/app/tasks/task-form'
import type { Sphere } from '@/lib/types/domain'

export function AddTask({
  spheres,
  defaultSphereId,
  label = '+ Добавить событие',
}: {
  spheres: Sphere[]
  defaultSphereId?: string
  label?: string
}) {
  const [isOpen, setIsOpen] = useState(false)

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="w-full rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-600 transition-colors hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-900"
      >
        {label}
      </button>
    )
  }

  return (
    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h2 className="mb-4 text-sm font-medium text-slate-900 dark:text-slate-100">
        Новое событие
      </h2>
      <TaskForm
        action={createTask}
        spheres={spheres}
        defaultSphereId={defaultSphereId}
        submitLabel="Создать"
        onSuccess={() => setIsOpen(false)}
        onCancel={() => setIsOpen(false)}
      />
    </div>
  )
}
