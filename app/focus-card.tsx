import Link from 'next/link'

import { StartTimer } from '@/app/start-timer'
import type { PlanItem } from '@/lib/types/domain'

/**
 * Одна главная задача крупно и кнопка «Старт» — чтобы утром было видно, с
 * чего начать. Единственная цветная карточка экрана: взгляд идёт сюда.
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
    <section className={item ? 'rounded-[1.25rem] bg-focus p-4 text-white sm:p-5' : 'card p-4 sm:p-5'}>
      <h2 className={`text-sm font-medium ${item ? 'text-white/80' : 'text-muted'}`}>
        {item?.scope === 'week' ? 'Главное на неделе' : 'Главное сегодня'}
      </h2>

      {item ? (
        <>
          <p className="mt-1.5 text-xl leading-snug font-bold">{item.title}</p>
          {goalTitle ? <p className="mt-1 text-sm text-white/80">{goalTitle}</p> : null}
          <div className="mt-4">
            <StartTimer key={item.id} itemId={item.id} />
          </div>
        </>
      ) : (
        <p className="mt-1.5 text-sm text-ink-2">
          {hasGoals ? 'На сегодня всё сделано или задач нет. ' : 'Плана пока нет. '}
          <Link href="/plan" className="font-medium text-accent underline-offset-2 hover:underline">
            {hasGoals ? 'Добавить задачу' : 'Записать цели и шаги'}
          </Link>
        </p>
      )}

      {weekFocus ? (
        <p
          className={`mt-4 border-t pt-3 text-sm whitespace-pre-line ${
            item ? 'border-white/20 text-white/90' : 'border-line text-ink-2'
          }`}
        >
          <span className="font-semibold">Фокус недели: </span>
          {weekFocus}
        </p>
      ) : null}
    </section>
  )
}
