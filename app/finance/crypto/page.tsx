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
  'rounded-xl border border-line-strong px-3 py-1.5 text-xs text-ink-2 transition-colors hover:bg-sunken'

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
    <main className="page">
      <Nav current="/finance/crypto" />

      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Крипта</h1>
        <Link href="/finance/setup?section=crypto" className={setupLinkClass}>
          Настроить биржи и кошельки
        </Link>
      </div>
      <FinanceTabs current="/finance/crypto" />

      {!hasAccounts ? (
        <div className="mt-6 space-y-3">
          <p className="text-sm text-ink-2">
            Биржи и кошельки: что где лежит (USDT, ETH, мелкие монеты), что в работе (Earn, стейкинг, P2P), итог в
            долларах и как менялось по месяцам. Обычные деньги — во вкладке «Деньги», сюда не входят.
          </p>
          <SafetyNote />
          <Link
            href="/finance/setup?section=crypto"
            className="inline-block rounded-xl bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:bg-accent-strong"
          >
            Добавить биржу или кошелёк
          </Link>
        </div>
      ) : (
        <>
          <section className="card mt-6 p-4">
            <p className="text-sm text-muted">Всего в крипте</p>
            <p className="money mt-0.5 text-4xl font-bold tracking-tight tabular-nums text-ink">
              {formatUsd(summary.netUsd)}
            </p>
            {kzt !== null ? (
              <p className="money text-sm tabular-nums text-ink-2">{formatKzt(summary.netUsd * kzt)}</p>
            ) : null}

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted">Стейблы (USDT и др.)</dt>
                <dd className="text-ink">
                  {share(summary.stableUsd, summary.ownUsd)} %{' '}
                  <span className="money text-muted">· {formatUsd(summary.stableUsd)}</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">В работе</dt>
                <dd className="text-ink">
                  {share(summary.inWorkUsd, summary.ownUsd)} %{' '}
                  <span className="money text-muted">· {formatUsd(summary.inWorkUsd)}</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Свободно</dt>
                <dd className="money text-ink">{formatUsd(summary.freeUsd)}</dd>
              </div>
              {summary.monthlyInterestUsd > 0 ? (
                <div>
                  <dt className="text-xs text-muted">Капает в месяц, примерно</dt>
                  <dd className="money text-good">
                    +{formatUsd(summary.monthlyInterestUsd)}
                    {kzt !== null ? (
                      <span className="text-muted"> · {formatKzt(summary.monthlyInterestUsd * kzt)}</span>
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
              <p className="mt-2 text-xs text-muted">Без суммы: {summary.empty} — впиши ниже.</p>
            ) : null}
          </section>

          {coins.length > 0 ? (
            <section className="mt-8">
              <h2 className="font-semibold text-ink">По монетам</h2>
              <ul className="mt-3 space-y-2">
                {coins.map((coin) => (
                  <li key={coin.asset} className="card p-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm font-medium text-ink">
                        {coin.asset === 'мелочь' ? 'Мелочь' : coin.asset}{' '}
                        {coin.asset !== 'мелочь' ? (
                          <span className="money font-normal text-muted">
                            {formatAmount(coin.amount, coin.asset)}
                          </span>
                        ) : null}
                      </p>
                      <p className="money text-sm tabular-nums text-ink-2">
                        {formatUsd(coin.usd)} · {share(coin.usd, summary.cryptoUsd)} %
                      </p>
                    </div>
                    <p className="mt-1 text-xs text-muted">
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
            <h2 className="font-semibold text-ink">Где сколько лежит</h2>
            <p className="mt-1 text-xs text-muted">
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
            colorClass="fill-accent"
            emptyText="График появится со второго месяца: обнови суммы хотя бы раз в месяц, например в конце."
            {...history}
          />
        </>
      )}

      <section className="mt-8 space-y-2 text-xs text-muted">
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
