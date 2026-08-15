'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'

import { signIn, type SignInState } from '@/app/login/actions'

const initialState: SignInState = { status: 'idle' }

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-lg bg-slate-900 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
    >
      {pending ? 'Отправляем…' : 'Получить ссылку для входа'}
    </button>
  )
}

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction] = useActionState(signIn, initialState)

  if (state.status === 'sent') {
    return (
      <div className="space-y-3">
        <p className="text-sm text-slate-700 dark:text-slate-200">
          Письмо отправлено на <strong>{state.email}</strong>. Откройте ссылку из
          него — она действует один раз.
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Открывайте ссылку в этом же браузере — обмен кода привязан к нему.
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Не пришло? Проверьте спам и попробуйте ещё раз через минуту.
        </p>
      </div>
    )
  }

  return (
    <form action={formAction} className="space-y-4">
      {next ? <input type="hidden" name="next" value={next} /> : null}

      <div className="space-y-2">
        <label
          htmlFor="email"
          className="block text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition-colors focus:border-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-300"
        />
      </div>

      <SubmitButton />

      {state.status === 'error' ? (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.message}
        </p>
      ) : null}
    </form>
  )
}
