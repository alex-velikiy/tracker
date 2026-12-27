'use client'

import Link from 'next/link'
import { useRef, type ReactNode } from 'react'

import { Icon } from '@/components/icons'
import { NAV_GROUPS } from '@/components/nav-links'

/**
 * «Ещё» на телефоне: все разделы плитками. Родной <dialog> сам держит фокус
 * внутри и закрывается по Escape.
 */
export function MoreSheet({
  current,
  highlighted,
  children,
}: {
  current: string
  highlighted: boolean
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const close = () => dialog.current?.close()

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className={`flex flex-1 flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] ${
          highlighted ? 'font-semibold text-accent' : 'text-muted'
        }`}
      >
        <Icon name="more" className="size-6" />
        Ещё
      </button>

      <dialog
        ref={dialog}
        aria-label="Все разделы"
        // нажатие мимо листа приходит на сам dialog
        onClick={(event) => event.target === dialog.current && close()}
        className="mx-auto mt-auto mb-0 max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-surface p-0 text-ink backdrop:bg-black/50"
      >
        <div className="px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between">
            <p className="px-1 text-lg font-bold">Все разделы</p>
            <button type="button" onClick={close} aria-label="Закрыть" className="rounded-full bg-sunken p-2.5 text-muted">
              <Icon name="close" />
            </button>
          </div>

          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="mt-4">
              <p className="px-1 text-xs font-medium text-muted">{group.title}</p>
              <ul className="mt-2 grid grid-cols-3 gap-2">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={close}
                      aria-current={link.href === current ? 'page' : undefined}
                      className={`flex h-full flex-col items-center gap-1.5 rounded-2xl px-2 py-3 text-center text-xs ${
                        link.href === current ? 'bg-accent-soft font-semibold text-accent' : 'bg-sunken text-ink-2'
                      }`}
                    >
                      <Icon name={link.icon} className="size-6" />
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="mt-4">{children}</div>
        </div>
      </dialog>
    </>
  )
}
