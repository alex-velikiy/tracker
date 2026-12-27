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
        className="w-full rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm text-ink-2 transition-colors hover:border-line-strong hover:bg-sunken"
      >
        {label}
      </button>
    )
  }

  return (
    <div className="card p-4">
      <h2 className="mb-4 font-semibold text-ink">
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
