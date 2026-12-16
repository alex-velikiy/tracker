'use client'

import { useActionState } from 'react'

import { Field, FormError, Select, SubmitButton, TextArea, TextInput } from '@/components/ui/form'
import { idleFormState, type FormState } from '@/lib/actions/state'
import type { Goal } from '@/lib/types/domain'

type Action = (state: FormState, formData: FormData) => Promise<FormState>

export type MetricOption = { id: string; label: string }

export function GoalForm({
  action,
  goal,
  metrics,
  submitLabel,
  onSuccess,
  onCancel,
}: {
  action: Action
  goal?: Goal
  metrics: readonly MetricOption[]
  submitLabel: string
  onSuccess?: () => void
  onCancel?: () => void
}) {
  const [state, formAction] = useActionState(async (prev: FormState, data: FormData) => {
    const result = await action(prev, data)
    if (result.status === 'success') onSuccess?.()
    return result
  }, idleFormState)

  const errors = state.status === 'error' ? state.fieldErrors : undefined
  const key = goal?.id ?? 'new'

  return (
    <form action={formAction} className="space-y-4">
      {goal ? <input type="hidden" name="id" value={goal.id} /> : null}

      <Field label="Цель" htmlFor={`goal-title-${key}`} error={errors?.title}>
        <TextInput
          id={`goal-title-${key}`}
          name="title"
          defaultValue={goal?.title}
          maxLength={120}
          required
          placeholder="Например: вес 80 кг"
        />
      </Field>

      <Field
        label="Зачем"
        htmlFor={`goal-why-${key}`}
        hint="Одна-две строки для дней, когда не хочется"
        error={errors?.why}
      >
        <TextArea id={`goal-why-${key}`} name="why" rows={2} maxLength={500} defaultValue={goal?.why ?? undefined} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Срок" htmlFor={`goal-date-${key}`} error={errors?.targetDate}>
          <TextInput
            id={`goal-date-${key}`}
            name="targetDate"
            type="date"
            defaultValue={goal?.targetDate ?? undefined}
          />
        </Field>

        <Field
          label="Показатель"
          htmlFor={`goal-metric-${key}`}
          hint="Прогресс возьмётся из его замеров"
          error={errors?.metricId}
        >
          <Select id={`goal-metric-${key}`} name="metricId" defaultValue={goal?.metricId ?? ''}>
            <option value="">Без показателя</option>
            {metrics.map((metric) => (
              <option key={metric.id} value={metric.id}>
                {metric.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <FormError message={state.status === 'error' ? state.message : undefined} />

      <div className="flex gap-2">
        <SubmitButton pendingLabel="Сохраняем…">{submitLabel}</SubmitButton>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-4 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Отмена
          </button>
        ) : null}
      </div>
    </form>
  )
}
