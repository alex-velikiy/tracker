'use client'

import { useActionState, useEffect, useState } from 'react'

import { importPlan } from '@/app/plan/actions'
import { SubmitButton, TextArea } from '@/components/ui/form'
import { idleFormState } from '@/lib/actions/state'

const EXAMPLE = `Цель: Вес 80 кг
Зачем: сильнее и выносливее
Срок: 30.06.2027
Показатель: Вес
Неделя: 4 тренировки по программе
Сегодня: взвеситься утром

Без цели
Завтра: разобрать почту`

/**
 * Цели и шаги одним текстом. Свёрнуто по умолчанию: это для первой настройки
 * и для готовых планов, а не для каждодневной записи.
 */
export function ImportPlan() {
  const [state, formAction] = useActionState(importPlan, idleFormState)
  // Поле управляемое: React сбрасывает обычные поля формы после каждого
  // действия, и при ошибке набранный текст пропал бы.
  const [value, setValue] = useState('')
  // После удачной вставки поле очищаем, как раньше; при ошибке текст остаётся.
  useEffect(() => {
    if (state.status !== 'success') return
    const frame = window.requestAnimationFrame(() => setValue(''))
    return () => window.cancelAnimationFrame(frame)
  }, [state])

  return (
    <details className="rounded-xl border border-dashed border-slate-300 p-4 dark:border-slate-700">
      <summary className="cursor-pointer text-sm font-medium text-slate-700 dark:text-slate-200">
        Вставить план текстом
      </summary>
      <form action={formAction} className="mt-3 space-y-3">
        <TextArea
          name="plan"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          rows={10}
          placeholder={EXAMPLE}
          spellCheck={false}
          aria-label="План текстом"
        />
        <p className="text-xs text-slate-500 dark:text-slate-400">
          «Цель: …», под ней «Зачем», «Срок», «Показатель» и пункты «Неделя / След.
          неделя / Сегодня / Завтра». «Без цели» — пункты ни к чему не привязаны.
          Повторная вставка ничего не задвоит.
        </p>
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
            {state.message ?? 'Готово.'}
          </p>
        ) : null}
        <SubmitButton pendingLabel="Добавляю…">Добавить в план</SubmitButton>
      </form>
    </details>
  )
}
