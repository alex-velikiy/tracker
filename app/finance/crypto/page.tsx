import type { Metadata } from 'next'
import Link from 'next/link'

import { BalancesForm } from '@/app/finance/balances-form'
import { HistoryCard } from '@/app/finance/history-card'
import { historyBars, loadSection } from '@/app/finance/load'
import { SafetyNote } from '@/app/finance/safety-note'
import { FinanceTabs } from '@/app/finance/tabs'
import { Nav } from '@/components/nav'
import { formatAmount, formatKzt, formatUsd } from '@/lib/finance/format'
import { isStablecoin } from '@/lib/finance/assets'
import { share } from '@/lib/finance/summary'
import { requireUser } from '@/lib/supabase/auth'

export const metadata: Metadata = {
  title: 'Крипта — Финансы — Tracker',
}

const setupLinkClass =
  'rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'

/**
 * Крипта отдельно от денег: биржи и кошельки, итог в долларах, монеты по
 * местам, что в работе. С обычными деньгами в один итог не складывается.
 */
export default async function FinanceCryptoPage({ searchParams }: { searchParams: Promise<{ cur?: string }> }) {
  const [, { cur }] = await Promise.all([requireUser(), searchParams])
  const currency = cur === 'kzt' ? 'kzt' : 'usd'

  const data = await loadSection('crypto', currency)
  const { summary } = data
  const kzt = summary.kztPerUsd
  const hasAccounts = data.accounts.some((account) => account.archivedAt === null)
  const history = historyBars(data.history, currency === 'kzt' && kzt !== null ? 'kzt' : 'usd')
  const coins = [...summary.coins, ...(summary.dust ? [summary.dust] : [])]

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/finance/crypto" />

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">Крипта</h1>
        <Link href="/finance/setup?section=crypto" className={setupLinkClass}>
          Настроить биржи и кошельки
        </Link>
      </div>
      <FinanceTabs current="/finance/crypto" />

      {!hasAccounts ? (
        <div className="mt-6 space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Биржи и кошельки: что где лежит (USDT, ETH, мелкие монеты), что в работе (Earn, стейкинг, P2P), итог в
            долларах и как менялось по месяцам. Обычные деньги — во вкладке «Деньги», сюда не входят.
          </p>
          <SafetyNote />
          <Link
            href="/finance/setup?section=crypto"
            className="inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            Добавить биржу или кошелёк
          </Link>
        </div>
      ) : (
        <>
          <section className="mt-6 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <p className="text-sm text-slate-500 dark:text-slate-400">Всего в крипте</p>
            <p className="money mt-1 text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
              {formatUsd(summary.netUsd)}
            </p>
            {kzt !== null ? (
              <p className="money text-sm tabular-nums text-slate-600 dark:text-slate-300">{formatKzt(summary.netUsd * kzt)}</p>
            ) : null}

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Стейблы (USDT и др.)</dt>
                <dd className="text-slate-900 dark:text-slate-50">
                  {share(summary.stableUsd, summary.ownUsd)} %{' '}
                  <span className="money text-slate-500 dark:text-slate-400">· {formatUsd(summary.stableUsd)}</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">В работе</dt>
                <dd className="text-slate-900 dark:text-slate-50">
                  {share(summary.inWorkUsd, summary.ownUsd)} %{' '}
                  <span className="money text-slate-500 dark:text-slate-400">· {formatUsd(summary.inWorkUsd)}</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Свободно</dt>
                <dd className="money text-slate-900 dark:text-slate-50">{formatUsd(summary.freeUsd)}</dd>
              </div>
              {summary.monthlyInterestUsd > 0 ? (
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Капает в месяц, примерно</dt>
                  <dd className="money text-emerald-700 dark:text-emerald-400">
                    +{formatUsd(summary.monthlyInterestUsd)}
                    {kzt !== null ? (
                      <span className="text-slate-500 dark:text-slate-400"> · {formatKzt(summary.monthlyInterestUsd * kzt)}</span>
                    ) : null}
                  </dd>
                </div>
              ) : null}
            </dl>

            {summary.unpriced.length > 0 ? (
              <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
                Без курса и не в итоге: {summary.unpriced.join(', ')}. Цену можно задать вручную в настройках.
              </p>
            ) : null}
            {summary.empty > 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Без суммы: {summary.empty} — впиши ниже.</p>
            ) : null}
          </section>

          {coins.length > 0 ? (
            <section className="mt-8">
              <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">По монетам</h2>
              <ul className="mt-3 space-y-2">
                {coins.map((coin) => (
                  <li key={coin.asset} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-50">
                        {coin.asset === 'мелочь' ? 'Мелочь' : coin.asset}{' '}
                        {coin.asset !== 'мелочь' ? (
                          <span className="money font-normal text-slate-500 dark:text-slate-400">
                            {formatAmount(coin.amount, coin.asset)}
                          </span>
                        ) : null}
                      </p>
                      <p className="money text-sm tabular-nums text-slate-700 dark:text-slate-200">
                        {formatUsd(coin.usd)} · {share(coin.usd, summary.cryptoUsd)} %
                      </p>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {coin.places.map((place, index) => (
                        <span key={index} className="money mr-3 inline-block">
                          {place.name}
                          {place.label ? ` ${place.label}` : ''}
                          {place.inWork ? ' (в работе)' : ''}: {formatUsd(place.usd)}
                        </span>
                      ))}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="mt-8">
            <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">Где сколько лежит</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Пиши количество монет, а не доллары: 0,35 ETH, 1200 USDT. Поправил — сохрани, прошлое останется в истории. «В работе» и процент годовых отмечаются в настройках.
            </p>
            <div className="mt-3">
              <BalancesForm sections={data.sections} />
            </div>
          </section>

          <HistoryCard
            basePath="/finance/crypto"
            currency={currency === 'kzt' && kzt !== null ? 'kzt' : 'usd'}
            canKzt={kzt !== null}
            colorClass="fill-violet-600 dark:fill-violet-400"
            emptyText="График появится со второго месяца: обнови суммы хотя бы раз в месяц, например в конце."
            {...history}
          />
        </>
      )}

      <section className="mt-8 space-y-2 text-xs text-slate-500 dark:text-slate-400">
        <p>
          {summary.coins
            .filter((coin) => coin.amount > 0 && !isStablecoin(coin.asset))
            .slice(0, 4)
            .map((coin) => `${coin.asset} ≈ ${formatUsd(coin.usd / coin.amount)}`)
            .join(' · ')}
        </p>
        <p>
          {data.live.fetchedAt
            ? 'Курсы живые (CoinGecko), обновляются раз в 10 минут. Туда уходят только названия монет, без сумм. Стейблы считаются по 1 $. «Капает в месяц» — простой расчёт по проценту годовых.'
            : 'Курсы сейчас недоступны — посчитано по последним сохранённым.'}
        </p>
        <SafetyNote />
      </section>
    </main>
  )
}
