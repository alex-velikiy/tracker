import type { Metadata } from 'next'
import Link from 'next/link'

import { ArchiveFlowButton, FlowForm } from '@/app/finance/flows/flow-form'
import { HideMoney } from '@/app/finance/hide-money'
import { SafetyNote } from '@/app/finance/safety-note'
import { Nav } from '@/components/nav'
import { currentDate } from '@/lib/dates/day'
import { listFinanceFlows } from '@/lib/db/finance'
import { getUserSettings } from '@/lib/db/spheres'
import { formatLongDate } from '@/lib/format/date'
import { formatAmount, formatKzt, formatUsd, monthLabel } from '@/lib/finance/format'
import { addMonths, categoryTotals, monthlyFlows, monthOf } from '@/lib/finance/history'
import { requireUser } from '@/lib/supabase/auth'

export const metadata: Metadata = {
  title: 'Доход и расход — Финансы — Tracker',
}

/** Сколько месяцев показываем списком. Старое остаётся в базе и выгрузке. */
const LIST_MONTHS = 2

export default async function FinanceFlowsPage() {
  await requireUser()
  const settings = await getUserSettings()
  const today = currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)
  const year = today.slice(0, 4)
  const month = monthOf(today)

  // за год — ради подсказок категорий
  const flows = await listFinanceFlows(`${addMonths(month, -11)}-01`)
  const active = flows.filter((flow) => flow.archivedAt === null)
  const categories = [...new Set([...active].reverse().map((flow) => flow.category))].slice(0, 30)

  const listFrom = `${addMonths(month, -(LIST_MONTHS - 1))}-01`
  const recent = active.filter((flow) => flow.date >= listFrom).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  const [current] = monthlyFlows({ flows: active, today, months: 1 })
  const totals = categoryTotals(active, month)

  const kztOf = (value: number) => formatKzt(value)

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/finance" />

      <div className="mt-8 space-y-2">
        <Link href="/finance" className="text-xs text-slate-500 underline underline-offset-2 dark:text-slate-400">
          ← Финансы
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">Доход и расход</h1>
          <HideMoney />
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Доход по источникам и крупные траты. Каждую мелочь писать не нужно — достаточно того, что хочешь видеть
          по месяцам. В долларах и тенге пересчитывается по курсу на день записи.
        </p>
      </div>

      <div className="mt-6">
        <FlowForm today={today} categories={categories} />
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">
          {monthLabel(month, false)} {year}
        </h2>
        <dl className="money mt-3 grid grid-cols-3 gap-3 text-sm">
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Доход</dt>
            <dd className="text-emerald-700 dark:text-emerald-400">{kztOf(current.incomeKzt)}</dd>
            <dd className="text-xs text-slate-500 dark:text-slate-400">{formatUsd(current.incomeUsd)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Расход</dt>
            <dd className="text-rose-700 dark:text-rose-400">{kztOf(current.expenseKzt)}</dd>
            <dd className="text-xs text-slate-500 dark:text-slate-400">{formatUsd(current.expenseUsd)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500 dark:text-slate-400">Осталось</dt>
            <dd className="text-slate-900 dark:text-slate-50">{kztOf(current.incomeKzt - current.expenseKzt)}</dd>
            <dd className="text-xs text-slate-500 dark:text-slate-400">{formatUsd(current.incomeUsd - current.expenseUsd)}</dd>
          </div>
        </dl>
        {current.unpriced > 0 ? (
          <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
            Записей без курса: {current.unpriced} — они не вошли в пересчёт.
          </p>
        ) : null}

        {totals.length > 0 ? (
          <ul className="mt-4 space-y-1 text-sm">
            {totals.map((row) => (
              <li key={`${row.kind}:${row.category}`} className="flex justify-between gap-3">
                <span className="text-slate-700 dark:text-slate-200">
                  {row.kind === 'income' ? '＋' : '−'} {row.category}
                  {row.count > 1 ? <span className="text-slate-400"> · {row.count}</span> : null}
                </span>
                <span className="money tabular-nums text-slate-600 dark:text-slate-300">
                  {kztOf(row.kzt)} · {formatUsd(row.usd)}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">Записи за два месяца</h2>
        {recent.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Пока пусто.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {recent.map((flow) => (
              <li key={flow.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="text-sm text-slate-800 dark:text-slate-100">
                    {flow.category}{' '}
                    <span className={flow.kind === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                      <span className="money">
                        {flow.kind === 'income' ? '+' : '−'}
                        {formatAmount(flow.amount, flow.currency)}
                      </span>
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{formatLongDate(flow.date, year)}</p>
                </div>
                <ArchiveFlowButton id={flow.id} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-8">
        <SafetyNote />
      </div>
    </main>
  )
}
