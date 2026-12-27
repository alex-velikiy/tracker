import Link from 'next/link'

import { PlanRow } from '@/app/plan/plan-row'
import type { PlanRow as PlanRowData } from '@/lib/plan/view'
import { countDone } from '@/lib/plan/view'

/**
 * План на главном экране: задачи на сегодня и несделанные шаги недели.
 * Компактно — чтобы чек-лист привычек оставался на первом экране (раздел 6).
 * Сделанные шаги недели здесь не показываются: они видны на странице плана.
 */
export function PlanToday({
  dayRows,
  weekRows,
  goalTitle,
  hasGoals,
}: {
  dayRows: readonly PlanRowData[]
  weekRows: readonly PlanRowData[]
  goalTitle: ReadonlyMap<string, string>
  hasGoals: boolean
}) {
  const openSteps = weekRows.filter((row) => row.item.doneOn === null)
  const count = countDone(dayRows)

  if (dayRows.length === 0 && openSteps.length === 0) {
    return (
      <section className="card p-4">
        <p className="text-sm text-ink-2">
          {hasGoals ? 'На сегодня в плане пусто. ' : 'Плана пока нет. '}
          <Link href="/plan" className="underline underline-offset-2">
            {hasGoals ? 'Добавить задачу' : 'Записать цели и шаги'}
          </Link>
        </p>
      </section>
    )
  }

  return (
    <section className="card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-semibold text-ink">План на сегодня</h2>
        <p className="text-xs text-muted">
          {count.total > 0 ? `${count.done} из ${count.total} · ` : ''}
          <Link href="/plan" className="underline underline-offset-2">
            весь план
          </Link>
        </p>
      </div>

      {dayRows.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {dayRows.map((row) => (
            <PlanRow
              key={row.item.id}
              item={row.item}
              carriedFrom={row.carriedFrom}
              goalTitle={row.item.goalId ? goalTitle.get(row.item.goalId) : undefined}
              compact
            />
          ))}
        </ul>
      ) : null}

      {openSteps.length > 0 ? (
        <>
          <p className="mt-4 text-xs text-muted">Шаги этой недели</p>
          <ul className="mt-2 space-y-2">
            {openSteps.map((row) => (
              <PlanRow
                key={row.item.id}
                item={row.item}
                carriedFrom={row.carriedFrom}
                goalTitle={row.item.goalId ? goalTitle.get(row.item.goalId) : undefined}
                compact
              />
            ))}
          </ul>
        </>
      ) : null}
    </section>
  )
}
