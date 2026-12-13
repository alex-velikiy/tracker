'use client'

import { useActionState } from 'react'

import { ColorPicker, Field, FormError, Select, SubmitButton, TextInput } from '@/components/ui/form'
import { idleFormState, type FormState } from '@/lib/actions/state'
import type { Metric } from '@/lib/types/domain'
import { SPHERE_COLORS } from '@/lib/ui/sphere-colors'
import { metricDefaults } from '@/lib/validation/metrics'

type Action = (state: FormState, formData: FormData) => Promise<FormState>

function decimalValue(value: number | null | undefined): string | undefined {
  return value === null || value === undefined ? undefined : String(value).replace('.', ',')
}

/**
 * Форма показателя. Вид цели выводится из заполненных полей, отдельного
 * переключателя нет: срок задан — траектория, нет срока — дневная норма.
 */
export function MetricForm({
  action,
  metric,
  submitLabel,
  onSuccess,
  onCancel,
}: {
  action: Action
  metric?: Metric
  submitLabel: string
  onSuccess?: () => void
  onCancel?: () => void
}) {
  const [state, formAction] = useActionState(async (prev: FormState, data: FormData) => {
    const result = await action(prev, data)
    if (result.status === 'success') onSuccess?.()
    return result
  }, idleFormState)

  const errors = state.status === 'error' ? state.fieldErrors : undefined
  const key = metric?.id ?? 'new'

  return (
    <form action={formAction} className="space-y-4">
      {metric ? <input type="hidden" name="id" value={metric.id} /> : null}

      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <Field label="Название" htmlFor={`name-${key}`} error={errors?.name}>
          <TextInput
            id={`name-${key}`}
            name="name"
            defaultValue={metric?.name}
            placeholder="Вес"
            maxLength={60}
            required
          />
        </Field>
        <Field label="Единица" htmlFor={`unit-${key}`} error={errors?.unit}>
          <TextInput
            id={`unit-${key}`}
            name="unit"
            defaultValue={metric?.unit}
            placeholder="кг"
            maxLength={12}
          />
        </Field>
      </div>

      <Field label="Цвет" htmlFor={`color-${key}`} error={errors?.color}>
        <ColorPicker
          name="color"
          colors={SPHERE_COLORS}
          defaultValue={metric?.color ?? metricDefaults.color}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Цель"
          htmlFor={`targetValue-${key}`}
          hint="Пусто — просто наблюдать, без цели"
          error={errors?.targetValue}
        >
          <TextInput
            id={`targetValue-${key}`}
            name="targetValue"
            inputMode="decimal"
            defaultValue={decimalValue(metric?.targetValue)}
            placeholder="80"
          />
        </Field>
        <Field
          label="Срок"
          htmlFor={`targetDate-${key}`}
          hint="Со сроком — путь к значению. Без срока — дневная норма."
          error={errors?.targetDate}
        >
          <TextInput
            id={`targetDate-${key}`}
            name="targetDate"
            type="date"
            defaultValue={metric?.targetDate ?? undefined}
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Старт"
          htmlFor={`startValue-${key}`}
          hint="Откуда считается план. Пусто — с первого замера."
          error={errors?.startValue}
        >
          <TextInput
            id={`startValue-${key}`}
            name="startValue"
            inputMode="decimal"
            defaultValue={decimalValue(metric?.startValue)}
            placeholder="73"
          />
        </Field>
        <Field label="Дата старта" htmlFor={`startDate-${key}`} error={errors?.startDate}>
          <TextInput
            id={`startDate-${key}`}
            name="startDate"
            type="date"
            defaultValue={metric?.startDate ?? undefined}
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Для дневной нормы"
          htmlFor={`higherIsBetter-${key}`}
          hint="У калорий хорошо «не меньше», у сахара — «не больше»"
        >
          <Select
            id={`higherIsBetter-${key}`}
            name="higherIsBetter"
            defaultValue={metric?.higherIsBetter === false ? 'false' : 'true'}
          >
            <option value="true">Не меньше нормы</option>
            <option value="false">Не больше нормы</option>
          </Select>
        </Field>
        <label className="flex items-center gap-2 self-center pt-2 text-sm text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            name="quickEntry"
            defaultChecked={metric?.quickEntry ?? true}
            className="size-4 rounded border-slate-300"
          />
          Показывать в быстром вводе
        </label>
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
