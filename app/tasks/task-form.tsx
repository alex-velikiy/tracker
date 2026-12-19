'use client'

import { useActionState, useState } from 'react'

import {
  Field,
  FormError,
  Select,
  SubmitButton,
  TextArea,
  TextInput,
} from '@/components/ui/form'
import { idleFormState, type FormState } from '@/lib/actions/state'
import type { Sphere, Task, TaskKind } from '@/lib/types/domain'
import { looksLikeOutcome, taskDefaults } from '@/lib/validation/tasks'

type Action = (state: FormState, formData: FormData) => Promise<FormState>

export function TaskForm({
  action,
  spheres,
  task,
  defaultSphereId,
  submitLabel,
  onSuccess,
  onCancel,
}: {
  action: Action
  spheres: Sphere[]
  task?: Task
  defaultSphereId?: string
  submitLabel: string
  onSuccess?: () => void
  onCancel?: () => void
}) {
  const [kind, setKind] = useState<TaskKind>(task?.kind ?? 'daily')
  const [title, setTitle] = useState(task?.title ?? '')

  // Сворачивание формы — внутри действия, не в эффекте: setState в эффекте
  // вызывает каскадный рендер.
  const [state, formAction] = useActionState(async (prev: FormState, data: FormData) => {
    const result = await action(prev, data)
    if (result.status === 'success') onSuccess?.()
    return result
  }, idleFormState)

  const errors = state.status === 'error' ? state.fieldErrors : undefined
  const uid = task?.id ?? 'new'

  return (
    <form action={formAction} className="space-y-4">
      {task ? <input type="hidden" name="id" value={task.id} /> : null}

      <Field label="Сфера" htmlFor={`sphereId-${uid}`} error={errors?.sphereId}>
        <Select
          id={`sphereId-${uid}`}
          name="sphereId"
          defaultValue={task?.sphereId ?? defaultSphereId ?? spheres[0]?.id}
          required
        >
          {spheres.map((sphere) => (
            <option key={sphere.id} value={sphere.id}>
              {sphere.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Название" htmlFor={`title-${uid}`} error={errors?.title}>
        <TextInput
          id={`title-${uid}`}
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder={kind === 'daily' ? 'Тренировка' : 'Алкоголь'}
          maxLength={120}
          required
        />
      </Field>

      {looksLikeOutcome(title) ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Похоже на результат, а не на действие. Результат зависит не только от
          усилий, и штраф за честную работу быстро убивает интерес к системе.
          Надёжнее отмечать то, что полностью под вашим контролем: не «вес 78», а
          «взвесился и записал».
        </p>
      ) : null}

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-slate-700 dark:text-slate-200">
          Тип
        </legend>

        <div className="grid gap-2 sm:grid-cols-2">
          <KindOption
            name="kind"
            value="daily"
            checked={kind === 'daily'}
            onChange={() => setKind('daily')}
            title="Ежедневная"
            description="Ждёт отметки каждый день. За пропуск списывает XP."
          />
          <KindOption
            name="kind"
            value="adhoc"
            checked={kind === 'adhoc'}
            onChange={() => setKind('adhoc')}
            title="Разовое"
            description="Отмечается вручную, когда случилось. Пропусков не бывает."
          />
        </div>
      </fieldset>

      {kind === 'daily' ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Награда за выполнение"
              htmlFor={`xpFull-${uid}`}
              error={errors?.xpFull}
            >
              <TextInput
                id={`xpFull-${uid}`}
                name="xpFull"
                type="number"
                inputMode="numeric"
                step={1}
                min={1}
                defaultValue={task?.xpFull ?? taskDefaults.daily.xpFull}
                required
              />
            </Field>

            <Field
              label="Штраф за пропуск"
              htmlFor={`xpMiss-${uid}`}
              hint="Отдельное число, не зеркало награды. Пропуск при награде +15 вполне может стоить −3."
              error={errors?.xpMiss}
            >
              <TextInput
                id={`xpMiss-${uid}`}
                name="xpMiss"
                type="number"
                inputMode="numeric"
                step={1}
                max={0}
                defaultValue={task?.xpMiss ?? taskDefaults.daily.xpMiss}
                required
              />
            </Field>
          </div>

          <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
            <Field
              label="Награда за минимальную версию"
              htmlFor={`xpMin-${uid}`}
              hint="Оставьте пустым, чтобы выключить."
              error={errors?.xpMin}
            >
              <TextInput
                id={`xpMin-${uid}`}
                name="xpMin"
                type="number"
                inputMode="numeric"
                step={1}
                min={1}
                defaultValue={task?.xpMin ?? ''}
                placeholder="5"
              />
            </Field>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Урезанный вариант на плохой день: не час в зале, а десять
              отжиманий. Даёт меньше XP, но <strong>сохраняет серию</strong>. Без
              такого варианта торг с собой заканчивается нулём.
            </p>
          </div>

          <Field
            label="Rest-дни в неделю"
            htmlFor={`restDaysPerWeek-${uid}`}
            hint="Сколько пропусков в неделю прощается без штрафа и без обрыва серии. 0 — выключено."
            error={errors?.restDaysPerWeek}
          >
            <TextInput
              id={`restDaysPerWeek-${uid}`}
              name="restDaysPerWeek"
              type="number"
              inputMode="numeric"
              step={1}
              min={0}
              max={7}
              defaultValue={task?.restDaysPerWeek ?? taskDefaults.daily.restDaysPerWeek}
              required
            />
          </Field>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Значение"
            htmlFor={`xpValue-${uid}`}
            hint="Может быть отрицательным: «алкоголь» с −20 — обычный случай."
            error={errors?.xpValue}
          >
            <TextInput
              id={`xpValue-${uid}`}
              name="xpValue"
              type="number"
              inputMode="numeric"
              step={1}
              defaultValue={task?.xpValue ?? taskDefaults.adhoc.xpValue}
              required
            />
          </Field>

          <Field
            label="Лимит начислений в день"
            htmlFor={`dailyCap-${uid}`}
            hint="Только для положительных событий, чтобы нельзя было фармить XP повтором."
            error={errors?.dailyCap}
          >
            <TextInput
              id={`dailyCap-${uid}`}
              name="dailyCap"
              type="number"
              inputMode="numeric"
              step={1}
              min={1}
              defaultValue={task?.dailyCap ?? ''}
              placeholder="без лимита"
            />
          </Field>
        </div>
      )}

      <Field
        label="Когда и как делаю"
        htmlFor={`notes-${uid}`}
        error={errors?.notes}
        hint="Привяжи к тому, что уже делаешь каждый день, — так проще начать. Видно под привычкой на главной."
      >
        <TextArea
          id={`notes-${uid}`}
          name="notes"
          rows={2}
          defaultValue={task?.notes ?? ''}
          placeholder="После завтрака, телефон в сторону; считается — 20 минут"
        />
      </Field>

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

function KindOption({
  name,
  value,
  checked,
  onChange,
  title,
  description,
}: {
  name: string
  value: TaskKind
  checked: boolean
  onChange: () => void
  title: string
  description: string
}) {
  return (
    <label
      className={`cursor-pointer rounded-lg border p-3 transition-colors ${
        checked
          ? 'border-slate-900 bg-slate-50 dark:border-slate-100 dark:bg-slate-900'
          : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900'
      }`}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        className="sr-only"
      />
      <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
        {title}
      </span>
      <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
        {description}
      </span>
    </label>
  )
}
