import Link from 'next/link'

import { signOut } from '@/app/auth/actions'

const LINKS = [
  { href: '/', label: 'Дашборд' },
  { href: '/plan', label: 'План' },
  { href: '/sport', label: 'Спорт' },
  { href: '/review', label: 'Разбор' },
  { href: '/overview', label: 'Обзор' },
  { href: '/spheres', label: 'Сферы' },
  { href: '/tasks', label: 'События' },
  { href: '/history', label: 'История' },
  { href: '/season', label: 'Сезон' },
  { href: '/settings', label: 'Настройки' },
] as const

export function Nav({ current }: { current: string }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
      <nav className="flex flex-wrap gap-1">
        {LINKS.map((link) => {
          const isCurrent = link.href === current
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isCurrent ? 'page' : undefined}
              className={
                isCurrent
                  ? 'rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'rounded-lg px-3 py-2 text-sm text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }
            >
              {link.label}
            </Link>
          )
        })}
      </nav>

      <form action={signOut}>
        <button
          type="submit"
          className="rounded-lg px-3 py-2 text-sm text-slate-500 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          Выйти
        </button>
      </form>
    </header>
  )
}
