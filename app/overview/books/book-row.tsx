'use client'

import { useState } from 'react'

import { createBook, setBookStatus, updateBook } from '@/app/overview/actions'
import { BookForm } from '@/app/overview/books/book-form'
import { formatLongDate } from '@/lib/format/date'
import type { Book, BookStatus } from '@/lib/types/domain'

const textButtonClass =
  'rounded-lg px-2 py-1 text-sm text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'

/** Быстрые переходы между статусами, без открытия формы. */
const NEXT_STATUSES: Record<BookStatus, readonly { status: BookStatus; label: string }[]> = {
  planned: [{ status: 'reading', label: 'Начал' }],
  reading: [
    { status: 'done', label: 'Дочитал' },
    { status: 'dropped', label: 'Бросил' },
  ],
  done: [{ status: 'reading', label: 'Читаю снова' }],
  dropped: [{ status: 'reading', label: 'Вернуться' }],
}

function bookMeta(book: Book): string {
  const parts: string[] = []
  if (book.totalPages !== null) parts.push(`${book.totalPages} стр.`)
  if (book.status === 'reading' && book.currentPage > 0) parts.push(`на стр. ${book.currentPage}`)
  if (book.status === 'done' && book.finishedOn) {
    parts.push(`дочитана ${formatLongDate(book.finishedOn)} ${book.finishedOn.slice(0, 4)}`)
  }
  return parts.join(' · ')
}

export function BookRow({ book }: { book: Book }) {
  const [isEditing, setIsEditing] = useState(false)
  const meta = bookMeta(book)

  return (
    <li className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm">
            <span className="font-medium text-slate-900 dark:text-slate-50">{book.title}</span>
            {book.author ? (
              <span className="text-slate-500 dark:text-slate-400"> · {book.author}</span>
            ) : null}
          </p>
          {meta ? <p className="text-xs text-slate-500 dark:text-slate-400">{meta}</p> : null}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {NEXT_STATUSES[book.status].map((next) => (
            <form key={next.status} action={setBookStatus}>
              <input type="hidden" name="id" value={book.id} />
              <input type="hidden" name="status" value={next.status} />
              <button type="submit" className={textButtonClass}>
                {next.label}
              </button>
            </form>
          ))}
          <button type="button" onClick={() => setIsEditing((value) => !value)} className={textButtonClass}>
            {isEditing ? 'Свернуть' : 'Изменить'}
          </button>
        </div>
      </div>

      {isEditing ? (
        <div className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-800">
          <BookForm
            action={updateBook}
            book={book}
            submitLabel="Сохранить"
            onSuccess={() => setIsEditing(false)}
            onCancel={() => setIsEditing(false)}
          />
        </div>
      ) : null}
    </li>
  )
}

export function AddBook() {
  const [isOpen, setIsOpen] = useState(false)

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="w-full rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-600 transition-colors hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-900"
      >
        + Добавить книгу
      </button>
    )
  }

  return (
    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h2 className="mb-4 text-sm font-medium text-slate-900 dark:text-slate-100">Новая книга</h2>
      <BookForm
        action={createBook}
        submitLabel="Добавить"
        onSuccess={() => setIsOpen(false)}
        onCancel={() => setIsOpen(false)}
      />
    </div>
  )
}
