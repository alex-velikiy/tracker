'use client'

import { useActionState } from 'react'

import { decideConsent } from '@/app/oauth/consent/actions'
import { FormError } from '@/components/ui/form'
import { idleFormState } from '@/lib/actions/state'

export function ConsentForm({ authorizationId }: { authorizationId: string }) {
  const [state, action, pending] = useActionState(decideConsent, idleFormState)

  return (
    <form action={action} className="mt-6 space-y-3">
      <input type="hidden" name="authorizationId" value={authorizationId} />
      <FormError message={state.status === 'error' ? state.message : undefined} />
      <button
        type="submit"
        name="decision"
        value="approve"
        disabled={pending}
        className="w-full rounded-lg bg-slate-900 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-slate-700 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
      >
        {pending ? 'Секунду…' : 'Разрешить'}
      </button>
      <button
        type="submit"
        name="decision"
        value="deny"
        disabled={pending}
        className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        Не разрешать
      </button>
    </form>
  )
}
