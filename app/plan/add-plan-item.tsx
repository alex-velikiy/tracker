'use client'

import { useActionState, useRef, useState } from 'react'

import { createPlanItem } from '@/app/plan/actions'
import { Field, FormError, Select, SubmitButton, TextInput } from '@/components/ui/form'
import { idleFormState, type FormState } from '@/lib/actions/state'
import type { PlanScope } from '@/lib/types/domain'

export type GoalOption = { id: string; title: string }
export type WeekOption = { value: string; label: string }

/**
 * Добавление задачи на день или шага недели. Форма не закрывается после
 * сохранения: план обычно пишут сразу несколькими пунктами.
 */
export function AddPlanItem({
  scope,
  goals,
  today,
  weeks,
  defaultGoalId,
  label,
}: {
  scope: PlanScope
  goals: readonly GoalOption[]
  today: string
  weeks?: readonly WeekOption[]
  defaultGoalId?: string
  label: string
}) {
  const [isOpen, setIsOpen] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)

  const [state, formAction] = useActionState(async (prev: FormState, data: FormData) => {
    const result = await createPlanItem(prev, data)
    if (result.status === 'success') {
      // Сбрасываем только текст: дата и цель чаще всего те же для следующего пункта.
      if (titleRef.current) titleRef.current.value = ''
      titleRef.current?.focus()
    }
    return result
  }, idleFormState)

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="w-full rounded-xl border border-dashed border-slate-300 px-4 py-2.5 text-left text-sm text-slate-600 transition-colors hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-900"
      >
        + {label}
      </button>
    )
  }

  const errors = state.status === 'error' ? state.fieldErrors : undefined
  const key = `${scope}-${defaultGoalId ?? 'none'}`

  return (
    <form
      action={formAction}
      className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
    >
      <input type="hidden" name="scope" value={scope} />

      <Field label={scope === 'week' ? 'Шаг недели' : 'Задача'} htmlFor={`title-${key}`} error={errors?.title}>
        <TextInput
          ref={titleRef}
          id={`title-${key}`}
          name="title"
          maxLength={200}
          required
          autoFocus
          placeholder={scope === 'week' ? 'Например: записать 2 видео для Устаз+' : 'Например: позвонить в банк'}
        />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        {scope === 'week' && weeks ? (
          <Field label="Неделя" htmlFor={`date-${key}`} error={errors?.date}>
            <Select id={`date-${key}`} name="date" defaultValue={weeks[0]?.value}>
              {weeks.map((week) => (
                <option key={week.value} value={week.value}>
                  {week.label}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <Field label="День" htmlFor={`date-${key}`} error={errors?.date}>
            <TextInput id={`date-${key}`} name="date" type="date" min={today} defaultValue={today} required />
          </Field>
        )}

        <Field label="Цель" htmlFor={`goal-${key}`} error={errors?.goalId}>
          <Select id={`goal-${key}`} name="goalId" defaultValue={defaultGoalId ?? ''}>
            <option value="">Без цели</option>
            {goals.map((goal) => (
              <option key={goal.id} value={goal.id}>
                {goal.title}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <FormError message={state.status === 'error' ? state.message : undefined} />

      <div className="flex gap-2">
        <SubmitButton pendingLabel="Добавляем…">Добавить</SubmitButton>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="rounded-lg px-4 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Готово
        </button>
      </div>
    </form>
  )
}
