import type { Metadata } from 'next'
import Link from 'next/link'

import { BalancesForm } from '@/app/finance/balances-form'
import { HistoryCard } from '@/app/finance/history-card'
import { historyBars, loadSection } from '@/app/finance/load'
import { MonthBars } from '@/app/finance/month-bars'
import { SafetyNote } from '@/app/finance/safety-note'
import { FinanceTabs } from '@/app/finance/tabs'
import { Nav } from '@/components/nav'
import { listFinanceFlows } from '@/lib/db/finance'
import { formatKzt, formatUsd, monthLabel } from '@/lib/finance/format'
import { addMonths, monthlyFlows, monthOf } from '@/lib/finance/history'
import { share } from '@/lib/finance/summary'
import { requireUser } from '@/lib/supabase/auth'

export const metadata: Metadata = {
  title: 'Финансы — Tracker',
}

const FLOW_MONTHS = 6

const setupLinkClass =
  'rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'

/**
 * Обычные деньги: банк, наличные, депозит, долги. Крипта — на своей
 * странице и в этот итог не входит.
 */
export default async function FinanceMoneyPage({ searchParams }: { searchParams: Promise<{ cur?: string }> }) {
  await requireUser()
  const { cur } = await searchParams
  const currency = cur === 'usd' ? 'usd' : 'kzt'

  const data = await loadSection('money', currency)
  const { summary, today } = data
  const kzt = summary.kztPerUsd
  const hasAccounts = data.accounts.some((account) => account.archivedAt === null)

  const flows = await listFinanceFlows(`${addMonths(monthOf(today), -(FLOW_MONTHS - 1))}-01`)
  const flowMonths = monthlyFlows({ flows, today, months: FLOW_MONTHS })
  const thisMonth = flowMonths.at(-1)
  const hasFlows = flowMonths.some((month) => month.incomeUsd > 0 || month.expenseUsd > 0)
  const inKzt = currency === 'kzt' && kzt !== null
  const flowText = (kztValue: number, usdValue: number) => (inKzt ? formatKzt(kztValue) : formatUsd(usdValue))

  const main = (usd: number) => (kzt !== null ? formatKzt(usd * kzt) : formatUsd(usd))
  const both = (usd: number) => (kzt !== null ? `${formatKzt(usd * kzt)} · ${formatUsd(usd)}` : formatUsd(usd))
  const history = historyBars(data.history, inKzt ? 'kzt' : 'usd')

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/finance" />

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">Финансы</h1>
        <Link href="/finance/setup?section=money" className={setupLinkClass}>
          Настроить места
        </Link>
      </div>
      <FinanceTabs current="/finance" />

      {!hasAccounts ? (
        <div className="mt-6 space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Обычные деньги: банк, наличные, депозит, кто кому должен. Итог в тенге и долларах, где сколько лежит и
            как менялось по месяцам. Крипта считается отдельно, во вкладке «Крипта».
          </p>
          <SafetyNote />
          <Link
            href="/finance/setup?section=money"
            className="inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            Добавить первое место
          </Link>
        </div>
      ) : (
        <>
          <section className="mt-6 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <p className="text-sm text-slate-500 dark:text-slate-400">Всего денег чистыми</p>
            <p className="money mt-1 text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
              {main(summary.netUsd)}
            </p>
            {kzt !== null ? (
              <p className="money text-sm tabular-nums text-slate-600 dark:text-slate-300">{formatUsd(summary.netUsd)}</p>
            ) : null}

            {summary.inWorkUsd > 0 || summary.lentUsd > 0 || summary.debtUsd > 0 ? (
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
                {summary.inWorkUsd > 0 ? (
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">В работе (депозит и т. п.)</dt>
                    <dd className="text-slate-900 dark:text-slate-50">
                      {share(summary.inWorkUsd, summary.ownUsd)} %{' '}
                      <span className="money text-slate-500 dark:text-slate-400">· {main(summary.inWorkUsd)}</span>
                    </dd>
                  </div>
                ) : null}
                {summary.lentUsd > 0 ? (
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">Мне должны</dt>
                    <dd className="money text-slate-900 dark:text-slate-50">{both(summary.lentUsd)}</dd>
                  </div>
                ) : null}
                {summary.debtUsd > 0 ? (
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">Я должен</dt>
                    <dd className="money text-red-700 dark:text-red-400">{both(summary.debtUsd)}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}

            {summary.unpriced.length > 0 ? (
              <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
                Без курса и не в итоге: {summary.unpriced.join(', ')}.
              </p>
            ) : null}
            {summary.empty > 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Без суммы: {summary.empty} — впиши ниже.</p>
            ) : null}
          </section>

          <section className="mt-8">
            <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">Где сколько лежит</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Поменялась сумма — поправь цифру и сохрани. Прошлые суммы останутся в истории.
            </p>
            <div className="mt-3">
              <BalancesForm groups={data.groups} />
            </div>
          </section>

          <HistoryCard
            basePath="/finance"
            currency={inKzt ? 'kzt' : 'usd'}
            canKzt={kzt !== null}
            colorClass="fill-sky-600 dark:fill-sky-400"
            emptyText="График появится со второго месяца: обнови суммы хотя бы раз в месяц, например в конце."
            {...history}
          />
        </>
      )}

      <section className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">Доход и расход</h2>
          <Link href="/finance/flows" className="text-xs text-slate-500 underline-offset-2 hover:underline dark:text-slate-400">
            записать →
          </Link>
        </div>
        {!hasFlows ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            Записей пока нет. Доход и крупные траты пишутся во вкладке «Доход и расход» — здесь появятся столбики по
            месяцам.
          </p>
        ) : (
          <div className="mt-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            {thisMonth ? (
              <p className="money text-sm text-slate-700 dark:text-slate-200">
                {monthLabel(thisMonth.month, false)}: доход {flowText(thisMonth.incomeKzt, thisMonth.incomeUsd)}, расход{' '}
                {flowText(thisMonth.expenseKzt, thisMonth.expenseUsd)}, осталось{' '}
                {flowText(thisMonth.incomeKzt - thisMonth.expenseKzt, thisMonth.incomeUsd - thisMonth.expenseUsd)}
              </p>
            ) : null}
            <div className="mt-2">
              <MonthBars
                months={flowMonths.map((month, index) => ({
                  label: monthLabel(month.month, index === 0 || month.month.endsWith('-01')),
                  values: [inKzt ? month.incomeKzt : month.incomeUsd, inKzt ? month.expenseKzt : month.expenseUsd],
                }))}
                series={[
                  { key: 'income', className: 'fill-emerald-600 dark:fill-emerald-400', label: 'Доход' },
                  { key: 'expense', className: 'fill-rose-500 dark:fill-rose-400', label: 'Расход' },
                ]}
                ariaLabel="Доход и расход по месяцам"
              />
            </div>
          </div>
        )}
      </section>

      <section className="mt-8 space-y-2 text-xs text-slate-500 dark:text-slate-400">
        <p>
          {kzt !== null ? <>1 $ = {formatKzt(kzt)}. </> : null}
          {data.live.fetchedAt
            ? 'Курс живой (open.er-api.com), обновляется раз в 10 минут.'
            : summary.kztSource === 'saved'
              ? 'Курс сейчас недоступен — посчитано по последнему сохранённому.'
              : 'Курс сейчас недоступен.'}
        </p>
        <SafetyNote />
      </section>
    </main>
  )
}
