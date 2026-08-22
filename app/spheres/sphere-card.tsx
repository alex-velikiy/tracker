'use client'

import { useState } from 'react'

import { archiveSphere, moveSphere, updateSphere } from '@/app/spheres/actions'
import { SphereForm } from '@/app/spheres/sphere-form'
import type { Sphere } from '@/lib/types/domain'
import { sphereColorVars } from '@/lib/ui/sphere-colors'

const iconButtonClass =
  'rounded-lg border border-slate-300 px-2 py-1 text-sm text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'

const textButtonClass =
  'rounded-lg px-2 py-1 text-sm text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'

export function SphereCard({
  sphere,
  activeTaskCount,
  isFirst,
  isLast,
}: {
  sphere: Sphere
  activeTaskCount: number
  isFirst: boolean
  isLast: boolean
}) {
  const [isEditing, setIsEditing] = useState(false)

  return (
    <li className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            style={sphereColorVars(sphere.color)}
            className="sphere-bg size-3 shrink-0 rounded-full"
          />
          <div>
            <p className="font-medium text-slate-900 dark:text-slate-50">{sphere.name}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {sphere.xpPerLevel} XP на уровень
              {sphere.levelGrowthPercent > 0
                ? ` +${sphere.levelGrowthPercent}% за уровень`
                : ' (все уровни равны)'}{' '}
              · пол {sphere.hpFloor} ·{' '}
              {activeTaskCount === 0
                ? 'нет событий'
                : `событий: ${activeTaskCount}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <form action={moveSphere}>
            <input type="hidden" name="id" value={sphere.id} />
            <input type="hidden" name="direction" value="up" />
            <button
              type="submit"
              disabled={isFirst}
              aria-label={`Переместить «${sphere.name}» выше`}
              className={iconButtonClass}
            >
              ↑
            </button>
          </form>

          <form action={moveSphere}>
            <input type="hidden" name="id" value={sphere.id} />
            <input type="hidden" name="direction" value="down" />
            <button
              type="submit"
              disabled={isLast}
              aria-label={`Переместить «${sphere.name}» ниже`}
              className={iconButtonClass}
            >
              ↓
            </button>
          </form>

          <button
            type="button"
            onClick={() => setIsEditing((value) => !value)}
            className={textButtonClass}
          >
            {isEditing ? 'Свернуть' : 'Изменить'}
          </button>

          <form
            action={archiveSphere}
            onSubmit={(event) => {
              const message =
                activeTaskCount > 0
                  ? `Архивировать «${sphere.name}»? Вместе с ней в архив уйдут события: ${activeTaskCount}.`
                  : `Архивировать «${sphere.name}»?`
              if (!window.confirm(message)) event.preventDefault()
            }}
          >
            <input type="hidden" name="id" value={sphere.id} />
            <button type="submit" className={textButtonClass}>
              В архив
            </button>
          </form>
        </div>
      </div>

      {isEditing ? (
        <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
          <SphereForm
            action={updateSphere}
            sphere={sphere}
            submitLabel="Сохранить"
            onSuccess={() => setIsEditing(false)}
            onCancel={() => setIsEditing(false)}
          />
        </div>
      ) : null}
    </li>
  )
}
