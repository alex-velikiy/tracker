'use client'

import { useActionState } from 'react'

import { saveQuickEntry } from '@/app/overview/actions'
import { FormError, SubmitButton, TextInput } from '@/components/ui/form'
import { idleFormState } from '@/lib/actions/state'
import { QUICK_ENTRY_PREFIX } from '@/lib/metrics/quick-entry'

export type QuickEntryMetric = {
  id: string
  name: string
  unit: string
  /** Значение за сегодня, если уже внесено. */
  todayValue: number | null
  /** Последний замер — подсказка в пустом поле. */
  lastValue: number | null
}

/**
 * Быстрый ввод с телефона: все показатели одной формой, одно нажатие.
 * Пустое поле — «не мерил», оно не затирает ничего и не пишет ноль.
 */
export function QuickEntry({
  metrics,
  today,
}: {
  metrics: readonly QuickEntryMetric[]
  today: string
}) {
  const [state, formAction] = useActionState(saveQuickEntry, idleFormState)
  const errors = state.status === 'error' ? state.fieldErrors : undefined

  return (
    <form action={formAction} className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {metrics.map((metric) => {
          const name = `${QUICK_ENTRY_PREFIX}${metric.id}`
          return (
            <label key={metric.id} className="space-y-1">
              <span className="block truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                {metric.name}
                {metric.unit ? (
                  <span className="font-normal text-slate-500 dark:text-slate-400">, {metric.unit}</span>
                ) : null}
              </span>
              <TextInput
                name={name}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                defaultValue={metric.todayValue !== null ? String(metric.todayValue).replace('.', ',') : ''}
                placeholder={metric.lastValue !== null ? String(metric.lastValue).replace('.', ',') : ''}
              />
              {errors?.[name] ? (
                <span className="block text-xs text-red-600 dark:text-red-400">{errors[name]}</span>
              ) : null}
            </label>
          )
        })}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-1">
          <span className="block text-xs font-medium text-slate-700 dark:text-slate-200">День</span>
          <input
            type="date"
            name="date"
            defaultValue={today}
            max={today}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 outline-none sm:text-sm focus:border-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-300"
          />
        </label>
        <SubmitButton pendingLabel="Сохраняем…">Сохранить</SubmitButton>
        {state.status === 'success' ? (
          <p role="status" className="pb-2 text-xs text-emerald-700 dark:text-emerald-400">
            Сохранено
          </p>
        ) : null}
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Пустые поля пропускаются. Если за этот день значение уже было, оно заменится.
      </p>

      <FormError message={state.status === 'error' ? state.message : undefined} />
    </form>
  )
}
