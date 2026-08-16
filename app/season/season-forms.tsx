'use client'

import { useActionState, useState } from 'react'

import { endSeason, updateSeason } from '@/app/season/actions'
import { Field, FormError, SubmitButton, TextInput } from '@/components/ui/form'
import { idleFormState, type FormState } from '@/lib/actions/state'
import type { Season } from '@/lib/types/domain'

export function EditSeasonForm({ season }: { season: Season }) {
  const [isOpen, setIsOpen] = useState(false)

  // Закрытие живёт внутри действия, а не в эффекте: setState в эффекте
  // запускает каскадный рендер, а здесь он попадает в ту же транзакцию.
  const [state, formAction] = useActionState(async (prev: FormState, data: FormData) => {
    const result = await updateSeason(prev, data)
    if (result.status === 'success') setIsOpen(false)
    return result
  }, idleFormState)

  const errors = state.status === 'error' ? state.fieldErrors : undefined

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="rounded-lg px-2 py-1 text-sm text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        Изменить
      </button>
    )
  }

  return (
    <form action={formAction} className="mt-4 w-full space-y-4">
      <input type="hidden" name="id" value={season.id} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Название" htmlFor="season-name" error={errors?.name}>
          <TextInput
            id="season-name"
            name="name"
            defaultValue={season.name}
            maxLength={60}
            required
          />
        </Field>

        <Field
          label="Длина, дней"
          htmlFor="season-length"
          error={errors?.lengthDays}
        >
          <TextInput
            id="season-length"
            name="lengthDays"
            type="number"
            inputMode="numeric"
            step={1}
            min={1}
            max={366}
            defaultValue={season.lengthDays}
            required
          />
        </Field>
      </div>

      <FormError message={state.status === 'error' ? state.message : undefined} />

      <div className="flex gap-2">
        <SubmitButton pendingLabel="Сохраняем…">Сохранить</SubmitButton>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="rounded-lg px-4 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Отмена
        </button>
      </div>
    </form>
  )
}

export function EndSeasonForm({
  suggestedName,
  suggestedLength,
  isOver,
}: {
  suggestedName: string
  suggestedLength: number
  isOver: boolean
}) {
  const [isOpen, setIsOpen] = useState(false)

  const [state, formAction] = useActionState(async (prev: FormState, data: FormData) => {
    const result = await endSeason(prev, data)
    if (result.status === 'success') setIsOpen(false)
    return result
  }, idleFormState)

  const errors = state.status === 'error' ? state.fieldErrors : undefined

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={
          isOver
            ? 'rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white'
            : 'rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
        }
      >
        Завершить сезон
      </button>
    )
  }

  return (
    <form
      action={formAction}
      className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
      onSubmit={(event) => {
        if (
          !window.confirm(
            'Завершить сезон? Итоги сохранятся в архиве, а счётчики XP начнутся заново. Отменить это нельзя.',
          )
        ) {
          event.preventDefault()
        }
      }}
    >
      <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
        Новый сезон
      </h3>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Текущий уйдёт в архив вместе с итогами. Журнал сохранится целиком, но XP
        начнёт считаться заново — в этом и смысл сезона.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Название" htmlFor="next-name" error={errors?.name}>
          <TextInput
            id="next-name"
            name="name"
            defaultValue={suggestedName}
            maxLength={60}
            required
          />
        </Field>

        <Field label="Длина, дней" htmlFor="next-length" error={errors?.lengthDays}>
          <TextInput
            id="next-length"
            name="lengthDays"
            type="number"
            inputMode="numeric"
            step={1}
            min={1}
            max={366}
            defaultValue={suggestedLength}
            required
          />
        </Field>
      </div>

      <FormError message={state.status === 'error' ? state.message : undefined} />

      <div className="mt-4 flex gap-2">
        <SubmitButton pendingLabel="Завершаем…">
          Завершить и начать новый
        </SubmitButton>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="rounded-lg px-4 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Отмена
        </button>
      </div>
    </form>
  )
}
