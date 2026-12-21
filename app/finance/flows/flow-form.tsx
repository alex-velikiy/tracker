'use client'

import { startTransition, useActionState, useRef } from 'react'

import { addFlow, archiveFlow } from '@/app/finance/actions'
import { Field, FormError, Select, TextInput } from '@/components/ui/form'
import { idleFormState, type FormState } from '@/lib/actions/state'

const CURRENCIES = ['KZT', 'USD', 'USDT', 'EUR', 'RUB']

/**
 * Запись дохода или траты. Валюта и тип остаются после сохранения, сумма и
 * категория очищаются — так удобно внести несколько подряд.
 */
export function FlowForm({ today, categories }: { today: string; categories: readonly string[] }) {
  const formRef = useRef<HTMLFormElement>(null)
  const [state, formAction, isPending] = useActionState(async (prev: FormState, data: FormData) => {
    const result = await addFlow(prev, data)
    // После успеха чистим только сумму и категорию: форму не сбрасываем
    // целиком, чтобы при ошибке ничего не пропало, а тип и валюта остались.
    if (result.status === 'success' && formRef.current) {
      for (const name of ['amount', 'category']) {
        const field = formRef.current.elements.namedItem(name)
        if (field instanceof HTMLInputElement) field.value = ''
      }
    }
    return result
  }, idleFormState)
  const errors = state.status === 'error' ? state.fieldErrors : undefined

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    startTransition(() => formAction(data))
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <datalist id="finance-categories">
        {categories.map((category) => (
          <option key={category} value={category} />
        ))}
      </datalist>

      <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
        <Field label="Что" htmlFor="flow-kind" error={errors?.kind}>
          <Select id="flow-kind" name="kind" defaultValue="income">
            <option value="income">Доход</option>
            <option value="expense">Расход</option>
          </Select>
        </Field>
        <Field label="Категория" htmlFor="flow-category" hint="Устаз+, школа, еда, аренда…" error={errors?.category}>
          <TextInput id="flow-category" name="category" list="finance-categories" maxLength={40} autoComplete="off" required />
        </Field>
      </div>

      <div className="grid gap-3 grid-cols-[1fr_6.5rem] sm:grid-cols-[1fr_6.5rem_10rem]">
        <Field label="Сумма" htmlFor="flow-amount" error={errors?.amount}>
          <TextInput id="flow-amount" name="amount" inputMode="decimal" autoComplete="off" placeholder="0" required />
        </Field>
        <Field label="Валюта" htmlFor="flow-currency" error={errors?.currency}>
          <Select id="flow-currency" name="currency" defaultValue="KZT">
            {CURRENCIES.map((currency) => (
              <option key={currency} value={currency}>
                {currency}
              </option>
            ))}
          </Select>
        </Field>
        <div className="col-span-2 sm:col-span-1">
          <Field label="Дата" htmlFor="flow-date" error={errors?.date}>
            <TextInput id="flow-date" name="date" type="date" defaultValue={today} max={today} required />
          </Field>
        </div>
      </div>

      <FormError message={state.status === 'error' ? state.message : undefined} />
      {state.status === 'success' ? (
        <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
          Записано.
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
      >
        {isPending ? 'Сохраняем…' : 'Записать'}
      </button>
    </form>
  )
}

export function ArchiveFlowButton({ id }: { id: string }) {
  return (
    <form action={archiveFlow}>
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        className="rounded-lg px-2 py-1 text-xs text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
      >
        Убрать
      </button>
    </form>
  )
}
