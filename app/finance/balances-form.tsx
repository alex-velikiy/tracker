'use client'

import { startTransition, useActionState } from 'react'

import { saveBalances } from '@/app/finance/actions'
import { FormError } from '@/components/ui/form'
import { idleFormState } from '@/lib/actions/state'

export type BalanceRowData = {
  holdingId: string
  asset: string
  label: string | null
  /** Депозит (деньги) или «в работе» (крипта). */
  saved: boolean
  savedLabel: string
  /** «14 % годовых · ≈ 5 800 ₸ в месяц» или null. */
  interestText: string | null
  amountInput: string
  /** «обновлено 12 дек» или «ещё не вносил». */
  dateText: string
  /** «≈ 245 000 ₸ · $480» или «нет курса». */
  valueText: string
}

export type BalanceSection = {
  title: string
  hint?: string
  groups: BalanceGroup[]
}

export type BalanceGroup = {
  accountId: string
  name: string
  kindLabel: string
  totalText: string | null
  rows: BalanceRowData[]
}

/**
 * Все суммы одной формой: открыл, поправил цифры, «Сохранить всё». Поля уже
 * заполнены последними суммами, поэтому обновить можно только то, что
 * поменялось, а остальное сохранится как есть по сегодняшнему курсу.
 */
export function BalancesForm({ sections }: { sections: readonly BalanceSection[] }) {
  const [state, formAction, isPending] = useActionState(saveBalances, idleFormState)
  const errors = state.status === 'error' ? state.fieldErrors : undefined

  // Отправка вручную, а не через action={...}: React сбрасывает форму после
  // action, и при ошибке в одной сумме пропали бы все остальные правки.
  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    startTransition(() => formAction(data))
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {sections.map((section) =>
        section.groups.length === 0 ? null : (
          <section key={section.title} className="space-y-3">
            <div>
              <h3 className="text-sm font-medium text-slate-700 dark:text-slate-200">{section.title}</h3>
              {section.hint ? <p className="text-xs text-slate-500 dark:text-slate-400">{section.hint}</p> : null}
            </div>
          {section.groups.map((group) => (
        <fieldset key={group.accountId} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          <legend className="sr-only">{group.name}</legend>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-50">
              {group.name} <span className="font-normal text-slate-500 dark:text-slate-400">· {group.kindLabel}</span>
            </p>
            {group.totalText ? (
              <p className="money text-sm tabular-nums text-slate-700 dark:text-slate-200">{group.totalText}</p>
            ) : null}
          </div>

          {group.rows.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Пусто — добавь, что здесь лежит, в настройках.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {group.rows.map((row) => {
                const field = `amount:${row.holdingId}`
                const error = errors?.[field]
                return (
                  <li key={row.holdingId} className="grid grid-cols-[minmax(0,1fr)_9.5rem] items-center gap-x-3 gap-y-0.5">
                    <label htmlFor={field} className="min-w-0">
                      <span className="text-sm text-slate-800 dark:text-slate-100">
                        {row.asset}
                        {row.label ? <span className="text-slate-500 dark:text-slate-400"> · {row.label}</span> : null}
                        {row.saved ? (
                          <span className="ml-1.5 rounded bg-sky-100 px-1.5 py-0.5 text-[11px] text-sky-800 dark:bg-sky-950 dark:text-sky-200">
                            {row.savedLabel}
                          </span>
                        ) : null}
                      </span>
                      <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                        <span className="money">{row.valueText}</span> · {row.dateText}
                      </span>
                      {row.interestText ? (
                        <span className="block truncate text-xs text-emerald-700 dark:text-emerald-400">
                          <span className="money">{row.interestText}</span>
                        </span>
                      ) : null}
                    </label>
                    <input
                      id={field}
                      name={field}
                      inputMode="decimal"
                      autoComplete="off"
                      defaultValue={row.amountInput}
                      placeholder="0"
                      aria-invalid={error ? true : undefined}
                      className={`money w-full rounded-lg border bg-white px-3 py-2 text-right text-base tabular-nums text-slate-900 outline-none transition-colors focus:border-slate-900 sm:text-sm dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-300 ${
                        error ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                      }`}
                    />
                    {error ? <p className="col-span-2 text-xs text-red-600 dark:text-red-400">{error}</p> : null}
                  </li>
                )
              })}
            </ul>
          )}
        </fieldset>
      ))}
          </section>
        ),
      )}

      <FormError message={state.status === 'error' ? state.message : undefined} />
      {state.status === 'success' ? (
        <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
          {state.message ?? 'Сохранено'}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
        >
          {isPending ? 'Сохраняем…' : 'Сохранить всё'}
        </button>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Пустое поле пропускается, 0 — денег там больше нет.
        </p>
      </div>
    </form>
  )
}
