import type { IsoDate } from '@/lib/dates/day'
import type { Book } from '@/lib/types/domain'

/** Чистые функции для блока книг на обзоре. */

/** Процент прочитанного, если известно число страниц. */
export function bookProgress(book: Pick<Book, 'totalPages' | 'currentPage'>): number | null {
  if (book.totalPages === null || book.totalPages <= 0) return null
  return Math.min(100, Math.round((book.currentPage / book.totalPages) * 100))
}

/** Сколько книг дочитано в указанном году. */
export function booksFinishedInYear(
  books: readonly Pick<Book, 'status' | 'finishedOn'>[],
  year: number,
): number {
  const prefix = `${year}-`
  return books.filter(
    (book) => book.status === 'done' && book.finishedOn !== null && book.finishedOn.startsWith(prefix),
  ).length
}

/**
 * Что записать при обновлении страницы. Дошёл до последней — книга
 * прочитана; начал читать отложенную — она становится текущей.
 */
export function applyPageUpdate(
  book: Pick<Book, 'status' | 'totalPages' | 'startedOn' | 'finishedOn'>,
  page: number,
  today: IsoDate,
): Pick<Book, 'currentPage' | 'status' | 'startedOn' | 'finishedOn'> {
  const currentPage = book.totalPages !== null ? Math.min(page, book.totalPages) : page
  const finished = book.totalPages !== null && currentPage >= book.totalPages

  if (finished) {
    return {
      currentPage,
      status: 'done',
      startedOn: book.startedOn ?? today,
      finishedOn: book.finishedOn ?? today,
    }
  }

  return {
    currentPage,
    status: 'reading',
    startedOn: book.startedOn ?? (page > 0 ? today : null),
    finishedOn: null,
  }
}

/** Что записать при смене статуса вручную. */
export function applyStatusChange(
  book: Pick<Book, 'startedOn' | 'finishedOn' | 'totalPages' | 'currentPage'>,
  status: Book['status'],
  today: IsoDate,
): Pick<Book, 'status' | 'startedOn' | 'finishedOn' | 'currentPage'> {
  switch (status) {
    case 'reading':
      return { status, startedOn: book.startedOn ?? today, finishedOn: null, currentPage: book.currentPage }
    case 'done':
      return {
        status,
        startedOn: book.startedOn ?? today,
        finishedOn: book.finishedOn ?? today,
        currentPage: book.totalPages ?? book.currentPage,
      }
    case 'dropped':
    case 'planned':
      return { status, startedOn: book.startedOn, finishedOn: null, currentPage: book.currentPage }
  }
}
