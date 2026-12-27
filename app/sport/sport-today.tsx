import Link from 'next/link'

import { Icon } from '@/components/icons'
import { Ring } from '@/components/ring'
import type { Workout } from '@/lib/training/today'

/**
 * Тренировка на главном экране: что сегодня по программе и сколько подходов
 * отмечено. Сами подходы вписываются на странице «Спорт».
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

  const title = !hasProgram ? 'Тренировки' : rest ? (workout?.day.title ?? 'Отдых по программе') : workout.day.title
  const detail = !hasProgram
    ? 'Программы пока нет, её можно вставить текстом'
    : rest
      ? 'Сегодня без тренировки'
      : finished
        ? 'Тренировка сделана'
        : `${progress.done} из ${progress.total} подходов`

  return (
    <Link href="/sport" className="card flex items-center gap-3 p-4 transition-colors hover:bg-sunken">
      <Ring percent={progress.total === 0 ? 0 : (progress.done / progress.total) * 100} size={48} stroke={5} className="text-good">
        <Icon name="sport" className={`size-5 ${finished ? 'text-good' : 'text-ink-2'}`} />
      </Ring>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-ink">{title}</span>
        <span className="block text-xs text-muted">{detail}</span>
      </span>
      <Icon name="arrow" className="size-5 text-faint" />
    </Link>
  )
}
