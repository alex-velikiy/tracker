'use client'

import { useActionState } from 'react'

import { disconnectClaude } from '@/app/settings/claude-actions'
import { FormError, SubmitButton } from '@/components/ui/form'
import { idleFormState } from '@/lib/actions/state'

export function ClaudeDisconnect({ clientIds }: { clientIds: string[] }) {
  const [state, action] = useActionState(disconnectClaude, idleFormState)

  return (
    <form action={action} className="space-y-2">
      {clientIds.map((clientId) => (
        <input key={clientId} type="hidden" name="clientId" value={clientId} />
      ))}
      <FormError message={state.status === 'error' ? state.message : undefined} />
      <SubmitButton variant="secondary" pendingLabel="Отключаю…">
        Отключить Claude
      </SubmitButton>
    </form>
  )
}
