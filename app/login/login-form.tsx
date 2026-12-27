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
      className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-medium text-on-accent transition-colors hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-60"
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
        <p className="text-sm text-ink-2">
          Письмо отправлено на <strong>{state.email}</strong>. Откройте ссылку из
          него — она действует один раз.
        </p>
        <p className="text-xs text-muted">
          Открывайте ссылку в этом же браузере — обмен кода привязан к нему.
        </p>
        <p className="text-xs text-muted">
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
          className="block text-sm font-medium text-ink-2"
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
          className="w-full rounded-xl border border-line-strong bg-surface px-4 py-3 text-sm text-ink outline-none transition-colors focus:border-accent"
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
