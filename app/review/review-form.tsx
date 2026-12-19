'use client'

import { useActionState, useEffect, useState } from 'react'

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
  // Поле управляемое: React сбрасывает обычные поля формы после каждого
  // действия, и при ошибке набранный текст пропал бы.
  const [answers, setAnswers] = useState({ wentWell, gotInWay, focus, steps: '' })
  // После сохранения шаги уже в плане — поле шагов очищаем, ответы оставляем.
  useEffect(() => {
    if (state.status !== 'success') return
    const frame = window.requestAnimationFrame(() => setAnswers((prev) => ({ ...prev, steps: '' })))
    return () => window.cancelAnimationFrame(frame)
  }, [state])
  const bind = (name: keyof typeof answers) => ({
    name,
    value: answers[name],
    onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) =>
      setAnswers((prev) => ({ ...prev, [name]: event.target.value })),
  })

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="weekStart" value={weekStart} />

      <Field label="Что получилось на этой неделе?" htmlFor="review-wentWell">
        <TextArea id="review-wentWell" {...bind('wentWell')} rows={3} maxLength={1000} />
      </Field>

      <Field label="Что мешало?" htmlFor="review-gotInWay">
        <TextArea id="review-gotInWay" {...bind('gotInWay')} rows={3} maxLength={1000} />
      </Field>

      <Field label="Что главное на следующей неделе?" htmlFor="review-focus">
        <TextArea id="review-focus" {...bind('focus')} rows={2} maxLength={1000} />
      </Field>

      <Field
        label={`Шаги на неделю ${nextWeekLabel} — каждый с новой строки`}
        htmlFor="review-steps"
        hint="Шаги сразу попадут в «План» на следующую неделю. Повторное сохранение их не задвоит."
      >
        <TextArea
          id="review-steps"
          {...bind('steps')}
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
