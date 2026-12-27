import Link from 'next/link'

import { signOut } from '@/app/auth/actions'
import { Icon } from '@/components/icons'
import { MoreSheet } from '@/components/more-sheet'
import { NAV_GROUPS, TAB_HREFS } from '@/components/nav-links'

const ALL_LINKS = NAV_GROUPS.flatMap((group) => group.links)
const TABS = TAB_HREFS.flatMap((href) => ALL_LINKS.find((link) => link.href === href) ?? [])

function SignOut({ className }: { className: string }) {
  return (
    <form action={signOut}>
      <button type="submit" className={className}>
        <Icon name="exit" />
        Выйти
      </button>
    </form>
  )
}

/**
 * Меню приложения. На телефоне — панель внизу, под большим пальцем; на
 * компьютере — колонка слева, где видно все разделы сразу.
 */
export function Nav({ current }: { current: string }) {
  const inMore = current !== '' && !TABS.some((tab) => tab.href === current)

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col overflow-y-auto border-r border-line bg-surface px-3 py-6 lg:flex">
        <p className="px-3 text-lg font-bold tracking-tight text-ink">Трекер</p>
        <nav aria-label="Разделы" className="mt-5 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="px-3 text-xs font-medium text-faint">{group.title}</p>
              <ul className="mt-1.5 space-y-0.5">
                {group.links.map((link) => {
                  const isCurrent = link.href === current
                  return (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        aria-current={isCurrent ? 'page' : undefined}
                        className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${
                          isCurrent
                            ? 'bg-accent-soft font-semibold text-accent'
                            : 'text-ink-2 hover:bg-sunken hover:text-ink'
                        }`}
                      >
                        <Icon name={link.icon} />
                        {link.label}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="mt-auto pt-6">
          <SignOut className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted transition-colors hover:bg-sunken hover:text-ink" />
        </div>
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        <nav aria-label="Основные разделы" className="mx-auto flex max-w-lg">
          {TABS.map((tab) => {
            const isCurrent = tab.href === current
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={isCurrent ? 'page' : undefined}
                className={`flex flex-1 flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] ${
                  isCurrent ? 'font-semibold text-accent' : 'text-muted'
                }`}
              >
                <Icon name={tab.icon} className="size-6" />
                {tab.label}
              </Link>
            )
          })}
          <MoreSheet current={current} highlighted={inMore}>
            <SignOut className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm text-muted" />
          </MoreSheet>
        </nav>
      </div>
    </>
  )
}
