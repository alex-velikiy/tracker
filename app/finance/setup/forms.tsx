'use client'

import { useActionState, useState } from 'react'

import {
  createAccount,
  createHolding,
  setAccountArchived,
  setHoldingArchived,
  updateAccount,
  updateHolding,
} from '@/app/finance/actions'
import { Field, FormError, Select, SubmitButton, TextInput } from '@/components/ui/form'
import { idleFormState, type FormState } from '@/lib/actions/state'
import type { FinanceAccount, FinanceAccountKind, FinanceHolding } from '@/lib/types/domain'
import { ACCOUNT_KIND_LABELS } from '@/lib/validation/finance'

type Action = (state: FormState, formData: FormData) => Promise<FormState>

const textButtonClass =
  'rounded-lg px-2 py-1 text-xs text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'

/** Подсказки тикеров: самое частое. Можно вписать любой. */
const ASSET_HINTS = ['KZT', 'USD', 'EUR', 'RUB', 'USDT', 'USDC', 'ETH', 'BTC', 'TON', 'SOL', 'BNB', 'TRX', 'NOT']

function useForm(action: Action, onSuccess?: () => void) {
  return useActionState(async (prev: FormState, data: FormData) => {
    const result = await action(prev, data)
    if (result.status === 'success') onSuccess?.()
    return result
  }, idleFormState)
}

function AccountFields({
  account,
  errors,
  idKey,
  kinds,
}: {
  account?: FinanceAccount
  errors?: Record<string, string>
  idKey: string
  kinds: readonly FinanceAccountKind[]
}) {
  const crypto = kinds.includes('exchange')
  // вид, который уже стоит у места, оставляем в списке, даже если он из другого раздела
  const options = account && !kinds.includes(account.kind) ? [...kinds, account.kind] : kinds
  return (
    <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
      <Field
        label="Название"
        htmlFor={`name-${idKey}`}
        hint={crypto ? 'Например: Bybit, Binance, OKX, MetaMask, Tonkeeper' : 'Например: Kaspi, Halyk, Наличные, Депозит'}
        error={errors?.name}
      >
        <TextInput id={`name-${idKey}`} name="name" defaultValue={account?.name} maxLength={40} autoComplete="off" required />
      </Field>
      <Field label="Что это" htmlFor={`kind-${idKey}`} error={errors?.kind}>
        <Select id={`kind-${idKey}`} name="kind" defaultValue={account?.kind ?? kinds[0]}>
          {options.map((kind) => (
            <option key={kind} value={kind}>
              {ACCOUNT_KIND_LABELS[kind]}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  )
}

export function AddAccount({ kinds, label }: { kinds: readonly FinanceAccountKind[]; label: string }) {
  const [open, setOpen] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const [state, formAction] = useForm(createAccount, () => setFormKey((key) => key + 1))
  const errors = state.status === 'error' ? state.fieldErrors : undefined

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
      >
        {label}
      </button>
    )
  }

  return (
    <form key={formKey} action={formAction} className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <AccountFields errors={errors} idKey="new" kinds={kinds} />
      <FormError message={state.status === 'error' ? state.message : undefined} />
      <div className="flex gap-2">
        <SubmitButton pendingLabel="Добавляем…">Добавить</SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className={textButtonClass}>
          Закрыть
        </button>
      </div>
    </form>
  )
}

function HoldingFields({
  holding,
  errors,
  idKey,
  withAmount,
}: {
  holding?: FinanceHolding
  errors?: Record<string, string>
  idKey: string
  withAmount: boolean
}) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[7rem_1fr]">
        <Field label="Валюта / монета" htmlFor={`asset-${idKey}`} error={errors?.asset}>
          <TextInput
            id={`asset-${idKey}`}
            name="asset"
            list="finance-asset-hints"
            defaultValue={holding?.asset}
            maxLength={10}
            autoCapitalize="characters"
            autoComplete="off"
            required
          />
        </Field>
        <Field label="Пометка" htmlFor={`label-${idKey}`} hint="Необязательно: Earn, спот, фьючерсы, P2P" error={errors?.label}>
          <TextInput id={`label-${idKey}`} name="label" defaultValue={holding?.label ?? undefined} maxLength={40} autoComplete="off" />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {withAmount ? (
          <Field label="Сколько сейчас" htmlFor={`amount-${idKey}`} hint="Можно позже" error={errors?.amount}>
            <TextInput id={`amount-${idKey}`} name="amount" inputMode="decimal" autoComplete="off" placeholder="0" />
          </Field>
        ) : null}
        <Field
          label="Своя цена, $ за 1"
          htmlFor={`price-${idKey}`}
          hint="Только если курс не находится или нашёлся не тот"
          error={errors?.manualPriceUsd}
        >
          <TextInput
            id={`price-${idKey}`}
            name="manualPriceUsd"
            inputMode="decimal"
            autoComplete="off"
            defaultValue={holding?.manualPriceUsd !== null && holding?.manualPriceUsd !== undefined ? String(holding.manualPriceUsd).replace('.', ',') : undefined}
          />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
        <input type="checkbox" name="inWork" defaultChecked={holding?.inWork ?? false} className="size-4" />
        В работе (стейкинг, Earn, P2P, депозит — не свободные деньги)
      </label>
    </div>
  )
}

function AddHolding({ accountId }: { accountId: string }) {
  const [open, setOpen] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const [state, formAction] = useForm(createHolding, () => setFormKey((key) => key + 1))
  const errors = state.status === 'error' ? state.fieldErrors : undefined

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={textButtonClass}>
        + валюта или монета
      </button>
    )
  }

  return (
    <form key={formKey} action={formAction} className="mt-2 space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
      <input type="hidden" name="accountId" value={accountId} />
      <HoldingFields errors={errors} idKey={`new-${accountId}`} withAmount />
      <FormError message={state.status === 'error' ? state.message : undefined} />
      {state.status === 'success' ? (
        <p role="status" className="text-xs text-emerald-700 dark:text-emerald-400">
          Добавлено. Можно добавить ещё.
        </p>
      ) : null}
      <div className="flex gap-2">
        <SubmitButton pendingLabel="Добавляем…">Добавить</SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className={textButtonClass}>
          Закрыть
        </button>
      </div>
    </form>
  )
}

function HoldingRow({ holding }: { holding: FinanceHolding }) {
  const [editing, setEditing] = useState(false)
  const [state, formAction] = useForm(updateHolding, () => setEditing(false))
  const errors = state.status === 'error' ? state.fieldErrors : undefined

  return (
    <li className="py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-800 dark:text-slate-100">
          {holding.asset}
          {holding.label ? <span className="text-slate-500 dark:text-slate-400"> · {holding.label}</span> : null}
          {holding.inWork ? <span className="text-sky-700 dark:text-sky-300"> · в работе</span> : null}
          {holding.manualPriceUsd !== null ? (
            <span className="text-slate-500 dark:text-slate-400"> · своя цена ${String(holding.manualPriceUsd).replace('.', ',')}</span>
          ) : null}
        </p>
        <div className="flex items-center">
          <button type="button" onClick={() => setEditing((value) => !value)} className={textButtonClass}>
            {editing ? 'Свернуть' : 'Изменить'}
          </button>
          <form action={setHoldingArchived}>
            <input type="hidden" name="id" value={holding.id} />
            <input type="hidden" name="archived" value="true" />
            <button type="submit" className={textButtonClass}>
              Убрать
            </button>
          </form>
        </div>
      </div>
      {editing ? (
        <form action={formAction} className="mt-2 space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
          <input type="hidden" name="id" value={holding.id} />
          <HoldingFields holding={holding} errors={errors} idKey={holding.id} withAmount={false} />
          <FormError message={state.status === 'error' ? state.message : undefined} />
          <SubmitButton pendingLabel="Сохраняем…">Сохранить</SubmitButton>
        </form>
      ) : null}
    </li>
  )
}

export function AccountCard({
  account,
  holdings,
  kinds,
}: {
  account: FinanceAccount
  holdings: readonly FinanceHolding[]
  kinds: readonly FinanceAccountKind[]
}) {
  const [editing, setEditing] = useState(false)
  const [state, formAction] = useForm(updateAccount, () => setEditing(false))
  const errors = state.status === 'error' ? state.fieldErrors : undefined

  return (
    <li className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-medium text-slate-900 dark:text-slate-50">
          {account.name}{' '}
          <span className="text-sm font-normal text-slate-500 dark:text-slate-400">· {ACCOUNT_KIND_LABELS[account.kind]}</span>
        </p>
        <div className="flex items-center">
          <button type="button" onClick={() => setEditing((value) => !value)} className={textButtonClass}>
            {editing ? 'Свернуть' : 'Изменить'}
          </button>
          <form action={setAccountArchived}>
            <input type="hidden" name="id" value={account.id} />
            <input type="hidden" name="archived" value="true" />
            <button type="submit" className={textButtonClass}>
              В архив
            </button>
          </form>
        </div>
      </div>

      {editing ? (
        <form action={formAction} className="mt-3 space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
          <input type="hidden" name="id" value={account.id} />
          <AccountFields account={account} errors={errors} idKey={account.id} kinds={kinds} />
          <FormError message={state.status === 'error' ? state.message : undefined} />
          <SubmitButton pendingLabel="Сохраняем…">Сохранить</SubmitButton>
        </form>
      ) : null}

      {holdings.length > 0 ? (
        <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
          {holdings.map((holding) => (
            <HoldingRow key={holding.id} holding={holding} />
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Пока пусто: добавь, что здесь лежит.</p>
      )}

      <div className="mt-2">
        <AddHolding accountId={account.id} />
      </div>
    </li>
  )
}

export function AssetHints() {
  return (
    <datalist id="finance-asset-hints">
      {ASSET_HINTS.map((asset) => (
        <option key={asset} value={asset} />
      ))}
    </datalist>
  )
}

export function RestoreButton({ id, kind }: { id: string; kind: 'account' | 'holding' }) {
  return (
    <form action={kind === 'account' ? setAccountArchived : setHoldingArchived}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="archived" value="false" />
      <button type="submit" className={textButtonClass}>
        Вернуть
      </button>
    </form>
  )
}
