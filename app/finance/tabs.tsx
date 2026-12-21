import Link from 'next/link'

import { HideMoney } from '@/app/finance/hide-money'

const TABS = [
  { href: '/finance', label: 'Деньги' },
  { href: '/finance/crypto', label: 'Крипта' },
  { href: '/finance/flows', label: 'Доход и расход' },
] as const

/** Переключатель разделов финансов: деньги и крипта — отдельные страницы со своими итогами. */
export function FinanceTabs({ current }: { current: (typeof TABS)[number]['href'] }) {
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
      <nav className="flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
        {TABS.map((tab) => {
          const active = tab.href === current
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={
                active
                  ? 'rounded-md bg-white px-3 py-1.5 text-sm font-medium text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-50'
                  : 'rounded-md px-3 py-1.5 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-50'
              }
            >
              {tab.label}
            </Link>
          )
        })}
      </nav>
      <HideMoney />
    </div>
  )
}
