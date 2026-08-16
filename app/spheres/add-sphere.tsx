'use client'

import { useState } from 'react'

import { createSphere } from '@/app/spheres/actions'
import { SphereForm } from '@/app/spheres/sphere-form'

export function AddSphere({ atSoftLimit }: { atSoftLimit: boolean }) {
  const [isOpen, setIsOpen] = useState(false)

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="w-full rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-600 transition-colors hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-900"
      >
        + Добавить сферу
      </button>
    )
  }

  return (
    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h2 className="mb-4 text-sm font-medium text-slate-900 dark:text-slate-100">
        Новая сфера
      </h2>

      {atSoftLimit ? (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          У вас уже много активных сфер. Система с десятком направлений обычно
          разваливается на второй неделе — но решать вам.
        </p>
      ) : null}

      <SphereForm
        action={createSphere}
        submitLabel="Создать"
        onSuccess={() => setIsOpen(false)}
        onCancel={() => setIsOpen(false)}
      />
    </div>
  )
}
