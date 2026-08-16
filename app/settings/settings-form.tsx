'use client'

import { useActionState } from 'react'

import { updateSettings } from '@/app/settings/actions'
import { Field, FormError, Select, SubmitButton, TextInput } from '@/components/ui/form'
import { idleFormState } from '@/lib/actions/state'
import type { UserSettings } from '@/lib/types/domain'

export function SettingsForm({
  settings,
  timezones,
}: {
  settings: UserSettings
  timezones: readonly string[]
}) {
  const [state, formAction] = useActionState(updateSettings, idleFormState)
  const errors = state.status === 'error' ? state.fieldErrors : undefined

  return (
    <form action={formAction} className="space-y-4">
      <Field
        label="Таймзона"
        htmlFor="timezone"
        hint="К ней привязывается дата события в журнале."
        error={errors?.timezone}
      >
        <Select id="timezone" name="timezone" defaultValue={settings.timezone} required>
          {timezones.map((zone) => (
            <option key={zone} value={zone}>
              {zone}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        label="Час смены дня"
        htmlFor="dayCutoffHour"
        hint="Действие раньше этого часа относится к предыдущему дню. По умолчанию 4: полночь как граница наказывает за поздний отбой дважды."
        error={errors?.dayCutoffHour}
      >
        <TextInput
          id="dayCutoffHour"
          name="dayCutoffHour"
          type="number"
          inputMode="numeric"
          step={1}
          min={0}
          max={23}
          defaultValue={settings.dayCutoffHour}
          required
        />
      </Field>

      <FormError message={state.status === 'error' ? state.message : undefined} />

      <div className="flex items-center gap-3">
        <SubmitButton pendingLabel="Сохраняем…">Сохранить</SubmitButton>
        {state.status === 'success' ? (
          <span className="text-sm text-slate-500 dark:text-slate-400">Сохранено</span>
        ) : null}
      </div>
    </form>
  )
}
