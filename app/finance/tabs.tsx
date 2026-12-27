import Link from 'next/link'

import { HideMoney } from '@/app/finance/hide-money'

const TABS = [
  { href: '/finance', label: 'Деньги' },
  { href: '/finance/crypto', label: 'Крипта' },
] as const

/** Переключатель разделов финансов: деньги и крипта — отдельные страницы со своими итогами. */
export function FinanceTabs({ current }: { current: (typeof TABS)[number]['href'] }) {
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
      <nav className="flex gap-1 rounded-xl bg-sunken p-1">
        {TABS.map((tab) => {
          const active = tab.href === current
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={
                active
                  ? 'rounded-md bg-surface px-3 py-1.5 text-sm font-medium text-ink shadow-sm'
                  : 'rounded-md px-3 py-1.5 text-sm text-ink-2 hover:text-ink'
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
