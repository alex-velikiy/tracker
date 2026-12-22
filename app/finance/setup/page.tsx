import type { Metadata } from 'next'
import Link from 'next/link'

import { SafetyNote } from '@/app/finance/safety-note'
import { AccountCard, AddAccount, AssetHints, RestoreButton } from '@/app/finance/setup/forms'
import { Nav } from '@/components/nav'
import { listFinanceAccounts, listFinanceHoldings } from '@/lib/db/finance'
import { accountsOf, type FinanceSection } from '@/lib/finance/summary'
import { requireUser } from '@/lib/supabase/auth'
import { ACCOUNT_KIND_LABELS, CRYPTO_KIND_ORDER, MONEY_KIND_ORDER } from '@/lib/validation/finance'

export const metadata: Metadata = {
  title: 'Места — Финансы — Tracker',
}

const TEXT: Record<FinanceSection, { title: string; back: string; backHref: string; add: string; intro: string; empty: string }> = {
  money: {
    title: 'Места для денег',
    back: '← Деньги',
    backHref: '/finance',
    add: 'Добавить место',
    intro:
      'Место — где лежат деньги: банк, наличные, депозит, кто кому должен. В месте — валюты: в Kaspi тенге, дома доллары. Депозит можно завести отдельным местом или отметить галочкой у суммы, а процент годовых — вписать, чтобы видеть, сколько капает. Биржи и кошельки — в разделе «Крипта».',
    empty: 'Мест пока нет. Начни с основного: Kaspi, наличные.',
  },
  crypto: {
    title: 'Биржи и кошельки',
    back: '← Крипта',
    backHref: '/finance/crypto',
    add: 'Добавить биржу или кошелёк',
    intro:
      'На бирже или в кошельке — монеты: на Bybit, например, USDT в Earn и ETH на споте. Тикер пиши латиницей (USDT, ETH, TON), курс подтянется сам. Отметь «в работе», если монеты в Earn, стейкинге или P2P.',
    empty: 'Пока пусто. Начни с биржи, где лежит USDT.',
  },
}

export default async function FinanceSetupPage({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  await requireUser()
  const { section: rawSection } = await searchParams
  const section: FinanceSection = rawSection === 'crypto' ? 'crypto' : 'money'
  const text = TEXT[section]
  const kinds = section === 'crypto' ? CRYPTO_KIND_ORDER : MONEY_KIND_ORDER

  const [allAccounts, holdings] = await Promise.all([listFinanceAccounts(), listFinanceHoldings()])
  const accounts = accountsOf(allAccounts, section)

  const active = accounts.filter((account) => account.archivedAt === null)
  const archivedAccounts = accounts.filter((account) => account.archivedAt !== null)
  const activeIds = new Set(active.map((account) => account.id))
  const archivedHoldings = holdings.filter((holding) => holding.archivedAt !== null && activeIds.has(holding.accountId))
  const nameById = new Map(accounts.map((account) => [account.id, account.name]))

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current={section === 'crypto' ? '/finance/crypto' : '/finance'} />
      {section === 'crypto' ? <AssetHints /> : null}

      <div className="mt-8 space-y-2">
        <Link href={text.backHref} className="text-xs text-slate-500 underline underline-offset-2 dark:text-slate-400">
          {text.back}
        </Link>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">{text.title}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">{text.intro}</p>
        <SafetyNote />
      </div>

      <div className="mt-6">
        <AddAccount kinds={kinds} label={text.add} />
      </div>

      {active.length === 0 ? (
        <p className="mt-6 rounded-xl border border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {text.empty}
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {active.map((account) => (
            <AccountCard
              key={account.id}
              account={account}
              kinds={kinds}
              holdings={holdings.filter((holding) => holding.accountId === account.id && holding.archivedAt === null)}
            />
          ))}
        </ul>
      )}

      {archivedAccounts.length + archivedHoldings.length > 0 ? (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm text-slate-500 dark:text-slate-400">
            Архив · {archivedAccounts.length + archivedHoldings.length}
          </summary>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            В итог не входит, но история по месяцам до дня архивации сохраняется.
          </p>
          <ul className="mt-2 space-y-1">
            {archivedAccounts.map((account) => (
              <li key={account.id} className="flex items-center justify-between gap-2 text-sm text-slate-600 dark:text-slate-300">
                <span>
                  {account.name} · {ACCOUNT_KIND_LABELS[account.kind]}
                </span>
                <RestoreButton id={account.id} kind="account" />
              </li>
            ))}
            {archivedHoldings.map((holding) => (
              <li key={holding.id} className="flex items-center justify-between gap-2 text-sm text-slate-600 dark:text-slate-300">
                <span>
                  {holding.asset}
                  {holding.label ? ` · ${holding.label}` : ''} — {nameById.get(holding.accountId)}
                </span>
                <RestoreButton id={holding.id} kind="holding" />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </main>
  )
}
