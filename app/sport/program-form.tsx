'use client'

import { useActionState, useState } from 'react'

import { saveProgram } from '@/app/sport/actions'
import { SubmitButton, TextArea } from '@/components/ui/form'
import { idleFormState } from '@/lib/actions/state'

const EXAMPLE = `Пн — Верх тела
Подтягивания: 4 × 5–8 | медленно вниз
Отжимания: 4 × 10–15

Ср — Ноги и пресс
Приседания: 4 × 15–20
Планка: 3 × 40 сек`

/**
 * Программа пишется текстом, как в заметках. Сохранение заменяет её целиком:
 * старая уходит в архив, записанные подходы остаются в истории.
 */
export function ProgramForm({ text }: { text: string }) {
  const [state, formAction] = useActionState(saveProgram, idleFormState)
  // Поле управляемое: React сбрасывает обычные поля формы после каждого
  // действия, и при ошибке набранный текст пропал бы.
  const [value, setValue] = useState(text)
  // Сохранённая программа поменялась (после сохранения или на другом
  // устройстве) — показываем её, а не старый набранный текст.
  const [savedText, setSavedText] = useState(text)
  if (text !== savedText) {
    setSavedText(text)
    setValue(text)
  }

  return (
    <form action={formAction} className="space-y-3">
      <TextArea
        name="program"
        rows={value === '' ? 8 : Math.min(30, value.split('\n').length + 2)}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={EXAMPLE}
        spellCheck={false}
        aria-label="Программа тренировок"
      />
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Строка дня — день недели и название: «Пн — Верх тела». Строка упражнения —
        «Название: подходы × цель | заметка». Без подходов («Прогулка: 30 мин») — один
        подход. Дни без строки — отдых.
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
          Программа сохранена.
        </p>
      ) : null}
      <SubmitButton pendingLabel="Сохраняю…">Сохранить программу</SubmitButton>
    </form>
  )
}
