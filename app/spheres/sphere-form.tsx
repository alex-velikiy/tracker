'use client'

import { useActionState, useState } from 'react'

import {
  ColorPicker,
  Field,
  FormError,
  SubmitButton,
  TextInput,
} from '@/components/ui/form'
import { idleFormState, type FormState } from '@/lib/actions/state'
import { levelCost } from '@/lib/scoring/xp'
import type { Sphere } from '@/lib/types/domain'
import { SPHERE_COLORS, sphereDefaults } from '@/lib/validation/spheres'

type Action = (state: FormState, formData: FormData) => Promise<FormState>

export function SphereForm({
  action,
  sphere,
  submitLabel,
  onSuccess,
  onCancel,
}: {
  action: Action
  sphere?: Sphere
  submitLabel: string
  onSuccess?: () => void
  onCancel?: () => void
}) {
  // Сворачивание формы делается внутри действия, а не в эффекте: setState в
  // эффекте вызывает каскадный рендер, здесь же он идёт в той же транзакции.
  const [state, formAction] = useActionState(async (prev: FormState, data: FormData) => {
    const result = await action(prev, data)
    if (result.status === 'success') onSuccess?.()
    return result
  }, idleFormState)

  const errors = state.status === 'error' ? state.fieldErrors : undefined

  // Проценты сами по себе ничего не говорят — рядом показываем, во что они
  // превращаются на конкретных уровнях.
  const [xpPerLevel, setXpPerLevel] = useState(
    String(sphere?.xpPerLevel ?? sphereDefaults.xpPerLevel),
  )
  const [growth, setGrowth] = useState(
    String(sphere?.levelGrowthPercent ?? sphereDefaults.levelGrowthPercent),
  )

  const curve = {
    xpPerLevel: Number(xpPerLevel) || 0,
    levelGrowthPercent: Number(growth) || 0,
  }
  const hasCurve = curve.xpPerLevel > 0

  return (
    <form action={formAction} className="space-y-4">
      {sphere ? <input type="hidden" name="id" value={sphere.id} /> : null}

      <Field label="Название" htmlFor={`name-${sphere?.id ?? 'new'}`} error={errors?.name}>
        <TextInput
          id={`name-${sphere?.id ?? 'new'}`}
          name="name"
          defaultValue={sphere?.name}
          placeholder="Здоровье"
          maxLength={60}
          required
        />
      </Field>

      <Field label="Цвет" htmlFor={`color-${sphere?.id ?? 'new'}`} error={errors?.color}>
        <ColorPicker
          name="color"
          colors={SPHERE_COLORS}
          defaultValue={sphere?.color ?? sphereDefaults.color}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="XP на уровень"
          htmlFor={`xpPerLevel-${sphere?.id ?? 'new'}`}
          hint="Сколько очков нужно набрать, чтобы уровень вырос на единицу"
          error={errors?.xpPerLevel}
        >
          <TextInput
            id={`xpPerLevel-${sphere?.id ?? 'new'}`}
            name="xpPerLevel"
            type="number"
            inputMode="numeric"
            step={1}
            min={1}
            value={xpPerLevel}
            onChange={(event) => setXpPerLevel(event.target.value)}
            required
          />
        </Field>

        <Field
          label="Рост уровня, %"
          htmlFor={`levelGrowthPercent-${sphere?.id ?? 'new'}`}
          hint="На столько дорожает каждый следующий уровень. 0 — все уровни равны."
          error={errors?.levelGrowthPercent}
        >
          <TextInput
            id={`levelGrowthPercent-${sphere?.id ?? 'new'}`}
            name="levelGrowthPercent"
            type="number"
            inputMode="numeric"
            step={1}
            min={0}
            max={200}
            value={growth}
            onChange={(event) => setGrowth(event.target.value)}
            required
          />
        </Field>
      </div>

      {hasCurve ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Стоимость уровней: 1-й — {levelCost(curve, 0)} XP, 3-й —{' '}
          {levelCost(curve, 2)}, 5-й — {levelCost(curve, 4)}, 10-й —{' '}
          {levelCost(curve, 9)}.
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Пол по XP"
          htmlFor={`hpFloor-${sphere?.id ?? 'new'}`}
          hint="Ниже этой границы сфера не опустится, каким бы плохим ни был месяц"
          error={errors?.hpFloor}
        >
          <TextInput
            id={`hpFloor-${sphere?.id ?? 'new'}`}
            name="hpFloor"
            type="number"
            inputMode="numeric"
            step={1}
            max={0}
            defaultValue={sphere?.hpFloor ?? sphereDefaults.hpFloor}
            required
          />
        </Field>
      </div>

      <FormError message={state.status === 'error' ? state.message : undefined} />

      <div className="flex gap-2">
        <SubmitButton pendingLabel="Сохраняем…">{submitLabel}</SubmitButton>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-4 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Отмена
          </button>
        ) : null}
      </div>
    </form>
  )
}
