import type { z } from 'zod'

/** Состояние формы для useActionState. */
export type FormState =
  | { status: 'idle' }
  | { status: 'success'; message?: string }
  | { status: 'error'; message: string; fieldErrors?: Record<string, string> }

export const idleFormState: FormState = { status: 'idle' }

/**
 * Первая ошибка по каждому полю. Показывать все сразу смысла нет: для одного
 * поля они почти всегда об одном и том же.
 */
export function toFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {}

  for (const issue of error.issues) {
    const field = issue.path.join('.')
    if (field && !(field in fieldErrors)) {
      fieldErrors[field] = issue.message
    }
  }

  return fieldErrors
}

export function validationFailed(error: z.ZodError): FormState {
  const fieldErrors = toFieldErrors(error)
  const firstMessage =
    Object.values(fieldErrors)[0] ?? error.issues[0]?.message ?? 'Проверьте поля формы'

  return { status: 'error', message: firstMessage, fieldErrors }
}
