import Link from 'next/link'

import type { Workout } from '@/lib/training/today'

/**
 * Тренировка на главном экране — одна строка: что сегодня по программе и
 * сколько подходов отмечено. Сами подходы вписываются на странице «Спорт».
 */
export function SportToday({
  hasProgram,
  workout,
  progress,
}: {
  hasProgram: boolean
  workout: Workout | null
  progress: { done: number; total: number }
}) {
  const rest = !workout || workout.exercises.length === 0
  const finished = progress.total > 0 && progress.done === progress.total

  let text: string
  if (!hasProgram) text = 'Программы тренировок пока нет'
  else if (rest) text = workout ? `Сегодня: ${workout.day.title}` : 'Сегодня отдых по программе'
  else if (finished) text = `Тренировка «${workout.day.title}» сделана`
  else text = `Тренировка: ${workout.day.title} · ${progress.done} из ${progress.total} подходов`

  return (
    <section className="mt-8">
      <Link
        href="/sport"
        className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm transition-colors hover:bg-slate-50 dark:hover:bg-slate-900 ${
          finished
            ? 'border-emerald-300 text-emerald-800 dark:border-emerald-800 dark:text-emerald-200'
            : 'border-slate-200 text-slate-800 dark:border-slate-800 dark:text-slate-100'
        }`}
      >
        <span>{text}</span>
        <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
          {hasProgram ? (rest || finished ? 'открыть' : 'начать') : 'составить'} →
        </span>
      </Link>
    </section>
  )
}
