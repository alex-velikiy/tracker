'use client'

import { useState } from 'react'

import { createBook, setBookStatus, updateBook } from '@/app/overview/actions'
import { BookForm } from '@/app/overview/books/book-form'
import { formatLongDate } from '@/lib/format/date'
import type { Book, BookStatus } from '@/lib/types/domain'

const textButtonClass =
  'rounded-xl px-2 py-1 text-sm text-ink-2 transition-colors hover:bg-sunken'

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
    <li className="card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm">
            <span className="font-medium text-ink">{book.title}</span>
            {book.author ? (
              <span className="text-muted"> · {book.author}</span>
            ) : null}
          </p>
          {meta ? <p className="text-xs text-muted">{meta}</p> : null}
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
        <div className="mt-3 border-t border-line pt-3">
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
        className="w-full rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm text-ink-2 transition-colors hover:border-line-strong hover:bg-sunken"
      >
        + Добавить книгу
      </button>
    )
  }

  return (
    <div className="card p-4">
      <h2 className="mb-4 font-semibold text-ink">Новая книга</h2>
      <BookForm
        action={createBook}
        submitLabel="Добавить"
        onSuccess={() => setIsOpen(false)}
        onCancel={() => setIsOpen(false)}
      />
    </div>
  )
}
