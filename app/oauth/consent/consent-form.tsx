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
        className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-medium text-on-accent transition-colors hover:bg-accent-strong disabled:opacity-60"
      >
        {pending ? 'Секунду…' : 'Разрешить'}
      </button>
      <button
        type="submit"
        name="decision"
        value="deny"
        disabled={pending}
        className="w-full rounded-xl border border-line-strong px-4 py-3 text-sm text-ink-2 transition-colors hover:bg-sunken disabled:opacity-60"
      >
        Не разрешать
      </button>
    </form>
  )
}
