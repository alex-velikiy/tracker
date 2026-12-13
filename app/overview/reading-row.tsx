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
    <li className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 text-sm">
          <span className="font-medium text-slate-900 dark:text-slate-50">{book.title}</span>
          {book.author ? (
            <span className="text-slate-500 dark:text-slate-400"> · {book.author}</span>
          ) : null}
        </p>
        <p className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
          {book.totalPages !== null
            ? `${book.currentPage} / ${book.totalPages} стр.`
            : `стр. ${book.currentPage}`}
        </p>
      </div>

      {progress !== null ? (
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-slate-900 dark:bg-slate-100"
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
          className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
