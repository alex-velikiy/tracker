import type { Metadata } from 'next'
import Link from 'next/link'

import { BalancesForm } from '@/app/finance/balances-form'
import { HistoryCard } from '@/app/finance/history-card'
import { historyBars, loadSection } from '@/app/finance/load'
import { SafetyNote } from '@/app/finance/safety-note'
import { FinanceTabs } from '@/app/finance/tabs'
import { Nav } from '@/components/nav'
import { formatKzt, formatUsd } from '@/lib/finance/format'
import { requireUser } from '@/lib/supabase/auth'

export const metadata: Metadata = {
  title: 'Финансы — Tracker',
}

const setupLinkClass =
  'rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'

/**
 * Обычные деньги: что можно тратить и что лежит в сохранности (депозиты,
 * с процентом). Крипта — на своей странице и в этот итог не входит.
 */
export default async function FinanceMoneyPage({ searchParams }: { searchParams: Promise<{ cur?: string }> }) {
  const [, { cur }] = await Promise.all([requireUser(), searchParams])
  const currency = cur === 'usd' ? 'usd' : 'kzt'

  const data = await loadSection('money', currency)
  const { summary } = data
  const kzt = summary.kztPerUsd
  const hasAccounts = data.accounts.some((account) => account.archivedAt === null)
  const inKzt = currency === 'kzt' && kzt !== null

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
            Обычные деньги: сколько можно тратить и сколько лежит в сохранности на депозитах, с процентом, который
            капает. Крипта считается отдельно, во вкладке «Крипта».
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
          <section className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-400">Можно тратить</p>
              <p className="money mt-1 text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                {main(summary.freeUsd)}
              </p>
              {kzt !== null ? (
                <p className="money text-sm tabular-nums text-slate-600 dark:text-slate-300">{formatUsd(summary.freeUsd)}</p>
              ) : null}
            </div>
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-400">Всего с депозитами</p>
              <p className="money mt-1 text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                {main(summary.ownUsd)}
              </p>
              {kzt !== null ? (
                <p className="money text-sm tabular-nums text-slate-600 dark:text-slate-300">{formatUsd(summary.ownUsd)}</p>
              ) : null}
            </div>
          </section>

          <dl className="mt-3 space-y-1 text-sm">
            {summary.inWorkUsd > 0 ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">На депозитах</dt>
                <dd className="money tabular-nums text-slate-900 dark:text-slate-50">{main(summary.inWorkUsd)}</dd>
              </div>
            ) : null}
            {summary.monthlyInterestUsd > 0 ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Капает в месяц, примерно</dt>
                <dd className="money tabular-nums text-emerald-700 dark:text-emerald-400">+{main(summary.monthlyInterestUsd)}</dd>
              </div>
            ) : null}
            {summary.lentUsd > 0 ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Мне должны</dt>
                <dd className="money tabular-nums text-slate-900 dark:text-slate-50">{both(summary.lentUsd)}</dd>
              </div>
            ) : null}
            {summary.debtUsd > 0 ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Я должен</dt>
                <dd className="money tabular-nums text-red-700 dark:text-red-400">{both(summary.debtUsd)}</dd>
              </div>
            ) : null}
            {summary.lentUsd > 0 || summary.debtUsd > 0 ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Чистыми, с долгами</dt>
                <dd className="money tabular-nums text-slate-900 dark:text-slate-50">{main(summary.netUsd)}</dd>
              </div>
            ) : null}
          </dl>

          {summary.unpriced.length > 0 ? (
            <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
              Без курса и не в итоге: {summary.unpriced.join(', ')}.
            </p>
          ) : null}
          {summary.empty > 0 ? (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Без суммы: {summary.empty} — впиши ниже.</p>
          ) : null}

          <section className="mt-8">
            <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">Где сколько лежит</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Поменялась сумма — поправь цифру и сохрани. Прошлые суммы останутся в истории. Депозит отмечается
              галочкой в настройках места.
            </p>
            <div className="mt-3">
              <BalancesForm sections={data.sections} />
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

      <section className="mt-8 space-y-2 text-xs text-slate-500 dark:text-slate-400">
        <p>
          {kzt !== null ? <>1 $ = {formatKzt(kzt)}. </> : null}
          {data.live.fetchedAt
            ? 'Курс живой (open.er-api.com), обновляется раз в 10 минут.'
            : summary.kztSource === 'saved'
              ? 'Курс сейчас недоступен — посчитано по последнему сохранённому.'
              : 'Курс сейчас недоступен.'}{' '}
          «Капает в месяц» — простой расчёт по проценту годовых, без капитализации.
        </p>
        <SafetyNote />
      </section>
    </main>
  )
}
