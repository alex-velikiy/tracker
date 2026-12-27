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
          ? 'border-good bg-good text-on-accent'
          : 'border-line-strong text-transparent hover:border-emerald-500 hover:text-emerald-500'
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
      className="rounded-md px-2.5 py-2 text-xs text-muted transition-colors hover:bg-sunken hover:text-ink-2 disabled:opacity-60"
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
      className={`card flex items-start gap-3 ${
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
              ? 'text-faint line-through'
              : 'text-ink'
          }`}
        >
          {item.title}
        </p>
        {meta.length > 0 ? (
          <p className="mt-0.5 text-xs text-muted">{meta.join(' · ')}</p>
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
