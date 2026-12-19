'use client'

import { useFormStatus } from 'react-dom'

import { archivePlanItem, postponePlanItem, togglePlanItem } from '@/app/plan/actions'
import { formatLongDate } from '@/lib/format/date'
import type { PlanItem } from '@/lib/types/domain'

function CheckButton({ done }: { done: boolean }) {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      disabled={pending}
      aria-pressed={done}
      aria-label={done ? 'Снять отметку' : 'Отметить сделанным'}
      className={`flex size-9 shrink-0 items-center justify-center rounded-lg border text-sm transition-colors disabled:opacity-60 ${
        done
          ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-slate-950'
          : 'border-slate-300 text-transparent hover:border-emerald-500 hover:text-emerald-500 dark:border-slate-600'
      }`}
    >
      ✓
    </button>
  )
}

function SmallButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-md px-2.5 py-2 text-xs text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-60 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
    >
      {children}
    </button>
  )
}

/**
 * Строка плана: отметка, текст и две тихие кнопки. «Позже» переносит задачу
 * на завтра (шаг — на следующую неделю) без штрафа: перенос — нормальная
 * часть плана, а не провал.
 */
export function PlanRow({
  item,
  goalTitle,
  carriedFrom,
  compact = false,
}: {
  item: PlanItem
  goalTitle?: string
  carriedFrom?: string | null
  compact?: boolean
}) {
  const done = item.doneOn !== null
  const meta: string[] = []
  if (goalTitle) meta.push(goalTitle)
  if (carriedFrom) {
    meta.push(item.scope === 'week' ? `с недели ${formatLongDate(carriedFrom)}` : `с ${formatLongDate(carriedFrom)}`)
  }

  return (
    <li
      className={`flex items-start gap-3 rounded-xl border border-slate-200 dark:border-slate-800 ${
        compact ? 'px-3 py-2' : 'p-3'
      }`}
    >
      <form action={togglePlanItem} className="pt-0.5">
        <input type="hidden" name="id" value={item.id} />
        <CheckButton done={done} />
      </form>

      <div className="min-w-0 flex-1 pt-1.5">
        <p
          className={`text-sm ${
            done
              ? 'text-slate-400 line-through dark:text-slate-500'
              : 'text-slate-900 dark:text-slate-50'
          }`}
        >
          {item.title}
        </p>
        {meta.length > 0 ? (
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{meta.join(' · ')}</p>
        ) : null}
      </div>

      {!done ? (
        <div className="flex shrink-0 items-center">
          <form action={postponePlanItem}>
            <input type="hidden" name="id" value={item.id} />
            <SmallButton>{item.scope === 'week' ? 'След. неделя' : 'Завтра'}</SmallButton>
          </form>
          {!compact ? (
            <form action={archivePlanItem}>
              <input type="hidden" name="id" value={item.id} />
              <SmallButton>Убрать</SmallButton>
            </form>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}
