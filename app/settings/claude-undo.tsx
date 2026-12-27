'use client'

import { useActionState } from 'react'

import { undoClaudeChange } from '@/app/settings/claude-actions'
import { FormError, SubmitButton } from '@/components/ui/form'
import { idleFormState } from '@/lib/actions/state'

export function ClaudeUndo({ callId }: { callId: string }) {
  const [state, action] = useActionState(undoClaudeChange, idleFormState)

  return (
    <form action={action} className="max-w-40 shrink-0 space-y-1 text-right">
      <input type="hidden" name="callId" value={callId} />
      <SubmitButton variant="secondary" pendingLabel="Возвращаю…">
        Вернуть
      </SubmitButton>
      <FormError message={state.status === 'error' ? state.message : undefined} />
    </form>
  )
}
