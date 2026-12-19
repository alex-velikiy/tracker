'use client'

import { useActionState, useState } from 'react'

import { saveSet } from '@/app/sport/actions'
import { idleFormState } from '@/lib/actions/state'

/**
 * Один подход: сколько сделал, с каким весом и галочка. Галочка сохраняет
 * числа; если подход уже отмечен и ничего не меняли — снимает отметку. Enter
 * в поле — то же, что галочка. Пустой вес — свой вес; в пустой подход
 * подставляется вес прошлого раза.
 */
export function SetCell({
  exerciseId,
  date,
  setNo,
  value,
  weight,
  done,
  placeholder,
  lastWeight = null,
}: {
  exerciseId: string
  date: string
  setNo: number
  value: number | null
  weight: number | null
  done: boolean
  placeholder?: string
  lastWeight?: number | null
}) {
  const saved = value === null ? '' : String(value)
  const savedWeight = weight === null ? '' : String(weight)
  const [input, setInput] = useState(saved)
  // Пустой подход сразу получает вес прошлого раза: гантели обычно те же.
  // Для работы со своим весом поле можно очистить.
  const untouched = value === null && weight === null && !done
  const [weightInput, setWeightInput] = useState(
    untouched && lastWeight !== null ? String(lastWeight) : savedWeight,
  )
  const [state, formAction, pending] = useActionState(saveSet, idleFormState)
  const nextDone = done && input === saved && weightInput === savedWeight ? '0' : '1'

  return (
    <form action={formAction} className="flex flex-col items-center gap-1">
      <input type="hidden" name="exerciseId" value={exerciseId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="setNo" value={setNo} />
      <input type="hidden" name="done" value={nextDone} />
      <span className="text-[10px] text-slate-400 dark:text-slate-500">{setNo}</span>
      <input
        name="value"
        inputMode="decimal"
        autoComplete="off"
        value={input}
        placeholder={placeholder}
        aria-label={`Подход ${setNo}: сколько сделал`}
        onChange={(event) => setInput(event.target.value)}
        className="w-14 rounded-md border border-slate-300 bg-white px-1 py-1.5 text-center text-base text-slate-900 outline-none placeholder:text-slate-300 focus:border-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-600 dark:focus:border-slate-300"
      />
      <label className="flex items-center gap-0.5 text-[10px] text-slate-400 dark:text-slate-500">
        <input
          name="weight"
          inputMode="decimal"
          autoComplete="off"
          value={weightInput}
          placeholder="–"
          aria-label={`Подход ${setNo}: вес в кг`}
          onChange={(event) => setWeightInput(event.target.value)}
          className="w-12 rounded border border-slate-200 bg-white px-0.5 py-1 text-center text-base text-slate-700 outline-none placeholder:text-slate-300 focus:border-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:placeholder:text-slate-600 dark:focus:border-slate-300"
        />
        кг
      </label>
      <button
        type="submit"
        disabled={pending}
        aria-pressed={done}
        aria-label={done ? `Подход ${setNo}: снять отметку` : `Подход ${setNo}: отметить`}
        className={`flex size-8 items-center justify-center rounded-lg border text-sm transition-colors disabled:opacity-60 ${
          done
            ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-slate-950'
            : 'border-slate-300 text-transparent hover:border-emerald-500 hover:text-emerald-500 dark:border-slate-600'
        }`}
      >
        ✓
      </button>
      {state.status === 'error' ? (
        <span className="max-w-16 text-center text-[10px] text-red-600 dark:text-red-400">
          {state.message}
        </span>
      ) : null}
    </form>
  )
}
