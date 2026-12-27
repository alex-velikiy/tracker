import type { Metadata } from 'next'
import Link from 'next/link'

import { AddBook, BookRow } from '@/app/overview/books/book-row'
import { Nav } from '@/components/nav'
import { listBooks } from '@/lib/db/books'
import { requireUser } from '@/lib/supabase/auth'
import type { Book, BookStatus } from '@/lib/types/domain'
import { BOOK_STATUS_LABELS } from '@/lib/validation/books'

export const metadata: Metadata = {
  title: 'Книги — Tracker',
}

const GROUPS: readonly BookStatus[] = ['reading', 'planned', 'done', 'dropped']

function sortBooks(status: BookStatus, books: Book[]): Book[] {
  if (status === 'done') {
    return [...books].sort((a, b) => (b.finishedOn ?? '').localeCompare(a.finishedOn ?? ''))
  }
  return books
}

export default async function BooksPage() {
  await requireUser()

  const books = await listBooks()

  return (
    <main className="page">
      <Nav current="/overview" />

      <div className="mt-1 space-y-2">
        <Link href="/overview" className="text-xs text-muted underline underline-offset-2">
          ← Обзор
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Книги</h1>
        <p className="text-sm text-muted">
          Что читаешь сейчас и что прочитал. Страницу, на которой остановился,
          удобно отмечать прямо на обзоре.
        </p>
      </div>

      <div className="mt-6">
        <AddBook />
      </div>

      {books.length === 0 ? (
        <p className="card mt-6 px-4 py-8 text-center text-sm text-muted">
          Книг пока нет.
        </p>
      ) : (
        GROUPS.map((status) => {
          const group = sortBooks(
            status,
            books.filter((book) => book.status === status),
          )
          if (group.length === 0) return null
          return (
            <section key={status} className="mt-8">
              <h2 className="text-sm font-medium text-muted">
                {BOOK_STATUS_LABELS[status]} · {group.length}
              </h2>
              <ul className="mt-3 space-y-2">
                {group.map((book) => (
                  <BookRow key={book.id} book={book} />
                ))}
              </ul>
            </section>
          )
        })
      )}
    </main>
  )
}
