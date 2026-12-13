'use client'

import { useActionState } from 'react'

import { Field, FormError, Select, SubmitButton, TextInput } from '@/components/ui/form'
import { idleFormState, type FormState } from '@/lib/actions/state'
import type { Book, BookStatus } from '@/lib/types/domain'
import { BOOK_STATUS_LABELS } from '@/lib/validation/books'

type Action = (state: FormState, formData: FormData) => Promise<FormState>

const STATUS_ORDER: readonly BookStatus[] = ['reading', 'planned', 'done', 'dropped']

export function BookForm({
  action,
  book,
  submitLabel,
  onSuccess,
  onCancel,
}: {
  action: Action
  book?: Book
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
  const key = book?.id ?? 'new'

  return (
    <form action={formAction} className="space-y-4">
      {book ? <input type="hidden" name="id" value={book.id} /> : null}

      <Field label="Название" htmlFor={`title-${key}`} error={errors?.title}>
        <TextInput
          id={`title-${key}`}
          name="title"
          defaultValue={book?.title}
          maxLength={200}
          required
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <Field label="Автор" htmlFor={`author-${key}`} error={errors?.author}>
          <TextInput id={`author-${key}`} name="author" defaultValue={book?.author ?? undefined} maxLength={120} />
        </Field>
        <Field label="Страниц" htmlFor={`totalPages-${key}`} error={errors?.totalPages}>
          <TextInput
            id={`totalPages-${key}`}
            name="totalPages"
            inputMode="numeric"
            defaultValue={book?.totalPages ?? undefined}
          />
        </Field>
      </div>

      <Field label="Статус" htmlFor={`status-${key}`} error={errors?.status}>
        <Select id={`status-${key}`} name="status" defaultValue={book?.status ?? 'reading'}>
          {STATUS_ORDER.map((status) => (
            <option key={status} value={status}>
              {BOOK_STATUS_LABELS[status]}
            </option>
          ))}
        </Select>
      </Field>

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
