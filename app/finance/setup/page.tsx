import type { Metadata } from 'next'
import Link from 'next/link'

import { SafetyNote } from '@/app/finance/safety-note'
import { AccountCard, AddAccount, AssetHints, RestoreButton } from '@/app/finance/setup/forms'
import { Nav } from '@/components/nav'
import { listFinanceAccounts, listFinanceHoldings } from '@/lib/db/finance'
import { requireUser } from '@/lib/supabase/auth'
import { ACCOUNT_KIND_LABELS } from '@/lib/validation/finance'

export const metadata: Metadata = {
  title: 'Места — Финансы — Tracker',
}

export default async function FinanceSetupPage() {
  await requireUser()
  const [accounts, holdings] = await Promise.all([listFinanceAccounts(), listFinanceHoldings()])

  const active = accounts.filter((account) => account.archivedAt === null)
  const archivedAccounts = accounts.filter((account) => account.archivedAt !== null)
  const activeIds = new Set(active.map((account) => account.id))
  const archivedHoldings = holdings.filter((holding) => holding.archivedAt !== null && activeIds.has(holding.accountId))
  const nameById = new Map(accounts.map((account) => [account.id, account.name]))

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/finance" />
      <AssetHints />

      <div className="mt-8 space-y-2">
        <Link href="/finance" className="text-xs text-slate-500 underline underline-offset-2 dark:text-slate-400">
          ← Финансы
        </Link>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">Места</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Место — где лежат деньги: банк, наличные, депозит, биржа, кошелёк, долг. В месте — валюты и монеты: на
          Bybit, например, USDT в Earn и ETH на споте. Тикер пиши латиницей (KZT, USD, USDT, ETH), курс подтянется
          сам.
        </p>
        <SafetyNote />
      </div>

      <div className="mt-6">
        <AddAccount />
      </div>

      {active.length === 0 ? (
        <p className="mt-6 rounded-xl border border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Мест пока нет. Начни с основного: Kaspi, наличные, биржа с USDT.
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {active.map((account) => (
            <AccountCard
              key={account.id}
              account={account}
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
