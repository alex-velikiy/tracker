'use client'

import { useActionState } from 'react'

import { updateBookPage } from '@/app/overview/actions'
import { SubmitButton } from '@/components/ui/form'
import { idleFormState } from '@/lib/actions/state'
import type { Book } from '@/lib/types/domain'

/** Книга, которую сейчас читаю: прогресс и поле «на какой я странице». */
export function ReadingRow({ book, progress }: { book: Book; progress: number | null }) {
  const [state, formAction] = useActionState(updateBookPage, idleFormState)

  return (
    <li className="card space-y-2 p-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 text-sm">
          <span className="font-medium text-ink">{book.title}</span>
          {book.author ? (
            <span className="text-muted"> · {book.author}</span>
          ) : null}
        </p>
        <p className="shrink-0 text-xs tabular-nums text-muted">
          {book.totalPages !== null
            ? `${book.currentPage} / ${book.totalPages} стр.`
            : `стр. ${book.currentPage}`}
        </p>
      </div>

      {progress !== null ? (
        <div className="h-1.5 overflow-hidden rounded-full bg-sunken">
          <div
            className="h-full rounded-full bg-accent"
            style={{ width: `${progress}%` }}
          />
        </div>
      ) : null}

      <form action={formAction} className="flex items-center gap-2">
        <input type="hidden" name="id" value={book.id} />
        <input
          name="page"
          type="number"
          inputMode="numeric"
          min={0}
          max={book.totalPages ?? undefined}
          defaultValue={book.currentPage}
          aria-label={`Страница в книге «${book.title}»`}
          className="w-24 rounded-xl border border-line-strong bg-surface px-3 py-1.5 text-sm text-ink outline-none focus:border-accent"
        />
        <SubmitButton variant="secondary" pendingLabel="…">
          Обновить
        </SubmitButton>
        {state.status === 'error' ? (
          <span className="text-xs text-red-600 dark:text-red-400">{state.message}</span>
        ) : null}
      </form>
    </li>
  )
}
