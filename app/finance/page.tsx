import type { Metadata } from 'next'
import Link from 'next/link'

import { BalancesForm } from '@/app/finance/balances-form'
import { HistoryCard } from '@/app/finance/history-card'
import { historyBars, loadSection } from '@/app/finance/load'
import { SafetyNote } from '@/app/finance/safety-note'
import { FinanceTabs } from '@/app/finance/tabs'
import { Nav } from '@/components/nav'
import { formatKzt, formatUsd } from '@/lib/finance/format'
import { share } from '@/lib/finance/summary'
import { requireUser } from '@/lib/supabase/auth'

export const metadata: Metadata = {
  title: 'Финансы — Tracker',
}

const setupLinkClass =
  'rounded-xl border border-line-strong px-3 py-1.5 text-xs text-ink-2 transition-colors hover:bg-sunken'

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
    <main className="page">
      <Nav current="/finance" />

      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Финансы</h1>
        <Link href="/finance/setup?section=money" className={setupLinkClass}>
          Настроить места
        </Link>
      </div>
      <FinanceTabs current="/finance" />

      {!hasAccounts ? (
        <div className="mt-6 space-y-3">
          <p className="text-sm text-ink-2">
            Обычные деньги: сколько можно тратить и сколько лежит в сохранности на депозитах, с процентом, который
            капает. Крипта считается отдельно, во вкладке «Крипта».
          </p>
          <SafetyNote />
          <Link
            href="/finance/setup?section=money"
            className="inline-block rounded-xl bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:bg-accent-strong"
          >
            Добавить первое место
          </Link>
        </div>
      ) : (
        <>
          <section className="card mt-5 p-4 sm:p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm text-muted">Можно тратить</p>
                <p className="money mt-0.5 text-4xl font-bold tracking-tight tabular-nums text-ink">{main(summary.freeUsd)}</p>
                {kzt !== null ? (
                  <p className="money mt-0.5 text-sm tabular-nums text-muted">{formatUsd(summary.freeUsd)}</p>
                ) : null}
              </div>
              <div>
                <p className="text-sm text-muted">Всего с депозитами</p>
                <p className="money mt-0.5 text-2xl font-bold tabular-nums text-ink sm:mt-3">{main(summary.ownUsd)}</p>
                {kzt !== null ? (
                  <p className="money mt-0.5 text-sm tabular-nums text-muted">{formatUsd(summary.ownUsd)}</p>
                ) : null}
              </div>
            </div>

            {summary.inWorkUsd > 0 && summary.ownUsd > 0 ? (
              <>
                {/* Между долями — просвет фоном карточки, подписи прямо под полосой */}
                <div className="mt-5 flex h-3 gap-0.5" aria-hidden>
                  <span className="rounded-l-full rounded-r-sm bg-accent" style={{ width: `${share(summary.freeUsd, summary.ownUsd)}%` }} />
                  <span className="min-w-1 flex-1 rounded-l-sm rounded-r-full bg-good" />
                </div>
                <div className="mt-2 flex justify-between gap-3 text-xs text-ink-2">
                  <span className="flex items-center gap-1.5">
                    <span aria-hidden className="size-2.5 rounded-full bg-accent" />
                    Свободные {share(summary.freeUsd, summary.ownUsd)} %
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span aria-hidden className="size-2.5 rounded-full bg-good" />
                    Депозиты <span className="money">{main(summary.inWorkUsd)}</span>
                  </span>
                </div>
              </>
            ) : null}

            {summary.monthlyInterestUsd > 0 || summary.lentUsd > 0 || summary.debtUsd > 0 ? (
          <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
            {summary.monthlyInterestUsd > 0 ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-muted">Капает в месяц, примерно</dt>
                <dd className="money tabular-nums text-good">+{main(summary.monthlyInterestUsd)}</dd>
              </div>
            ) : null}
            {summary.lentUsd > 0 ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-muted">Мне должны</dt>
                <dd className="money tabular-nums text-ink">{both(summary.lentUsd)}</dd>
              </div>
            ) : null}
            {summary.debtUsd > 0 ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-muted">Я должен</dt>
                <dd className="money tabular-nums text-red-700 dark:text-red-400">{both(summary.debtUsd)}</dd>
              </div>
            ) : null}
            {summary.lentUsd > 0 || summary.debtUsd > 0 ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-muted">Чистыми, с долгами</dt>
                <dd className="money tabular-nums text-ink">{main(summary.netUsd)}</dd>
              </div>
            ) : null}
          </dl>
            ) : null}
          </section>

          {summary.unpriced.length > 0 ? (
            <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
              Без курса и не в итоге: {summary.unpriced.join(', ')}.
            </p>
          ) : null}
          {summary.empty > 0 ? (
            <p className="mt-2 text-xs text-muted">Без суммы: {summary.empty} — впиши ниже.</p>
          ) : null}

          <section className="mt-8">
            <h2 className="font-semibold text-ink">Где сколько лежит</h2>
            <p className="mt-1 text-xs text-muted">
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
            colorClass="fill-accent"
            emptyText="График появится со второго месяца: обнови суммы хотя бы раз в месяц, например в конце."
            {...history}
          />
        </>
      )}

      <section className="mt-8 space-y-2 text-xs text-muted">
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
