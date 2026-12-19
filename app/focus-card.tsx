import Link from 'next/link'

import { StartTimer } from '@/app/start-timer'
import type { PlanItem } from '@/lib/types/domain'

/**
 * Первый экран: одна главная задача крупно и кнопка «Старт». Всё остальное
 * ниже и частично свёрнуто — чтобы утром было видно, с чего начать.
 */
export function FocusCard({
  item,
  goalTitle,
  hasGoals,
  weekFocus,
}: {
  item: PlanItem | null
  goalTitle: string | undefined
  hasGoals: boolean
  /** «Что главное на неделе» из воскресного разбора. */
  weekFocus: string | null
}) {
  return (
    <section className="mt-6 rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {item?.scope === 'week' ? 'Главное на неделе' : 'Главное сегодня'}
      </p>

      {item ? (
        <>
          <p className="mt-2 text-xl font-semibold leading-snug text-slate-900 dark:text-slate-50">
            {item.title}
          </p>
          {goalTitle ? (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{goalTitle}</p>
          ) : null}
          <div className="mt-4">
            <StartTimer key={item.id} itemId={item.id} />
          </div>
        </>
      ) : (
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          {hasGoals ? 'На сегодня всё сделано или задач нет. ' : 'Плана пока нет. '}
          <Link href="/plan" className="underline underline-offset-2">
            {hasGoals ? 'Добавить задачу' : 'Записать цели и шаги'}
          </Link>
        </p>
      )}

      {weekFocus ? (
        <p className="mt-4 border-t border-slate-200 pt-3 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-300">
          <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Фокус недели
          </span>
          <span className="mt-1 block whitespace-pre-line">{weekFocus}</span>
        </p>
      ) : null}
    </section>
  )
}

/** Общий уровень: сумма уровней сфер и средний прогресс до следующего. */
export function LevelBar({
  level,
  percent,
  seasonXp,
}: {
  level: number
  percent: number
  seasonXp: number
}) {
  return (
    <section className="mt-6 space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium text-slate-900 dark:text-slate-50">Общий уровень {level}</span>
        <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
          за сезон {seasonXp > 0 ? '+' : ''}
          {seasonXp} XP
        </span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </div>
    </section>
  )
}
