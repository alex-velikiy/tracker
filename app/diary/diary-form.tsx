'use client'

import { useActionState, useState } from 'react'

import { createDiaryEntry, updateDiaryEntry } from '@/app/diary/actions'
import { FormError, SubmitButton, TextArea, TextInput } from '@/components/ui/form'
import { idleFormState, type FormState } from '@/lib/actions/state'
import type { DiaryEntry } from '@/lib/types/domain'
import { MAX_DIARY_LENGTH } from '@/lib/validation/diary'

/** Поле для записи. Дата спрятана за умолчанием: почти всегда пишут о сегодня. */
export function DiaryForm({ today, entry, onDone }: { today: string; entry?: DiaryEntry; onDone?: () => void }) {
  // Поля управляемые: React сбрасывает форму после действия, и при ошибке текст пропал бы.
  const [body, setBody] = useState(entry?.body ?? '')
  const [date, setDate] = useState(entry?.date ?? today)
  const [state, formAction] = useActionState(async (prev: FormState, data: FormData) => {
    const result = await (entry ? updateDiaryEntry : createDiaryEntry)(prev, data)
    if (result.status === 'success') {
      if (!entry) setBody('')
      onDone?.()
    }
    return result
  }, idleFormState)
  const id = entry?.id ?? 'new'
  const error = state.status === 'error' ? (Object.values(state.fieldErrors ?? {})[0] ?? state.message) : undefined

  return (
    <form action={formAction} className="space-y-3">
      {entry ? <input type="hidden" name="id" value={entry.id} /> : null}
      <label htmlFor={`body-${id}`} className="sr-only">
        Запись
      </label>
      <TextArea
        id={`body-${id}`}
        name="body"
        rows={entry ? 5 : 3}
        maxLength={MAX_DIARY_LENGTH}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder="Что сегодня было, что мешало, о чём думал"
      />
      <FormError message={error} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-40">
          <TextInput
            type="date"
            name="date"
            aria-label="За какой день"
            value={date}
            max={today}
            onChange={(event) => setDate(event.target.value)}
            required
          />
        </div>
        <SubmitButton pendingLabel="Сохраняю…">{entry ? 'Сохранить' : 'Записать'}</SubmitButton>
        {onDone ? (
          <button type="button" onClick={onDone} className="rounded-xl px-3 py-2 text-sm text-ink-2 hover:bg-sunken">
            Отмена
          </button>
        ) : null}
      </div>
    </form>
  )
}
