import Link from 'next/link'

import { MonthBars, type BarMonth } from '@/app/finance/month-bars'

/** График «как менялось по месяцам» с переключателем ₸ / $. */
export function HistoryCard({
  basePath,
  currency,
  canKzt,
  bars,
  delta,
  partial,
  count,
  colorClass,
  emptyText,
}: {
  basePath: string
  currency: 'kzt' | 'usd'
  canKzt: boolean
  bars: BarMonth[]
  delta: string | null
  partial: boolean
  count: number
  colorClass: string
  emptyText: string
}) {
  const tab = (active: boolean) =>
    `rounded-lg px-2.5 py-1.5 ${active ? 'bg-accent text-on-accent' : 'text-muted hover:bg-sunken'}`

  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold text-ink">Как менялось по месяцам</h2>
        {canKzt ? (
          <div className="flex gap-1 text-xs">
            <Link href={`${basePath}?cur=kzt`} aria-current={currency === 'kzt' ? 'page' : undefined} className={tab(currency === 'kzt')}>
              ₸
            </Link>
            <Link href={`${basePath}?cur=usd`} aria-current={currency === 'usd' ? 'page' : undefined} className={tab(currency === 'usd')}>
              $
            </Link>
          </div>
        ) : null}
      </div>
      {count < 2 ? (
        <p className="mt-3 text-sm text-muted">{emptyText}</p>
      ) : (
        <div className="card mt-3 p-3">
          <MonthBars months={bars} series={[{ key: 'total', className: colorClass, label: 'Итог' }]} ariaLabel="Итог по месяцам" />
          <p className="mt-2 text-xs text-muted">
            {delta ? (
              <>
                За месяц: <span className="money">{delta}</span>.{' '}
              </>
            ) : null}
            По последней сумме на конец месяца и курсу на день ввода.
            {partial ? ' В части месяцев есть суммы без курса — там столбик ниже.' : ''}
          </p>
        </div>
      )}
    </section>
  )
}
