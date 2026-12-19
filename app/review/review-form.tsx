'use client'

import { useActionState } from 'react'

import { saveReview } from '@/app/review/actions'
import { Field, SubmitButton, TextArea } from '@/components/ui/form'
import { idleFormState } from '@/lib/actions/state'

/**
 * Три вопроса и шаги на следующую неделю. Ответы короткие: разбор — это пять
 * минут в воскресенье, а не сочинение.
 */
export function ReviewForm({
  weekStart,
  wentWell,
  gotInWay,
  focus,
  nextWeekLabel,
}: {
  weekStart: string
  wentWell: string
  gotInWay: string
  focus: string
  nextWeekLabel: string
}) {
  const [state, formAction] = useActionState(saveReview, idleFormState)

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="weekStart" value={weekStart} />

      <Field label="Что получилось на этой неделе?" htmlFor="review-wentWell">
        <TextArea id="review-wentWell" name="wentWell" rows={3} defaultValue={wentWell} maxLength={1000} />
      </Field>

      <Field label="Что мешало?" htmlFor="review-gotInWay">
        <TextArea id="review-gotInWay" name="gotInWay" rows={3} defaultValue={gotInWay} maxLength={1000} />
      </Field>

      <Field label="Что главное на следующей неделе?" htmlFor="review-focus">
        <TextArea id="review-focus" name="focus" rows={2} defaultValue={focus} maxLength={1000} />
      </Field>

      <Field
        label={`Шаги на неделю ${nextWeekLabel} — каждый с новой строки`}
        htmlFor="review-steps"
        hint="Шаги сразу попадут в «План» на следующую неделю. Повторное сохранение их не задвоит."
      >
        <TextArea
          id="review-steps"
          name="steps"
          rows={5}
          placeholder={'4 тренировки по программе\n5 дней по 60 минут Устаз+ до обеда\nЛечь до 00:00 хотя бы 5 раз'}
          spellCheck={false}
        />
      </Field>

      {state.status === 'error' ? (
        <p
          role="alert"
          className="whitespace-pre-line rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          {state.message}
        </p>
      ) : null}
      {state.status === 'success' ? (
        <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">
          {state.message ?? 'Сохранено.'}
        </p>
      ) : null}

      <SubmitButton pendingLabel="Сохраняю…">Сохранить разбор</SubmitButton>
    </form>
  )
}
