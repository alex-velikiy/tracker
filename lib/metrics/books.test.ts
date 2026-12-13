import { describe, expect, it } from 'vitest'

import {
  applyPageUpdate,
  applyStatusChange,
  bookProgress,
  booksFinishedInYear,
} from '@/lib/metrics/books'

describe('bookProgress', () => {
  it('считает процент и не выходит за 100', () => {
    expect(bookProgress({ totalPages: 300, currentPage: 150 })).toBe(50)
    expect(bookProgress({ totalPages: 300, currentPage: 400 })).toBe(100)
    expect(bookProgress({ totalPages: null, currentPage: 40 })).toBeNull()
  })
})

describe('booksFinishedInYear', () => {
  it('считает только дочитанные в этом году', () => {
    expect(
      booksFinishedInYear(
        [
          { status: 'done', finishedOn: '2026-03-01' },
          { status: 'done', finishedOn: '2025-12-31' },
          { status: 'reading', finishedOn: null },
          { status: 'dropped', finishedOn: null },
        ],
        2026,
      ),
    ).toBe(1)
  })
})

describe('applyPageUpdate', () => {
  const base = { status: 'planned' as const, totalPages: 200, startedOn: null, finishedOn: null }

  it('первая страница делает книгу текущей и ставит дату начала', () => {
    expect(applyPageUpdate(base, 10, '2026-12-13')).toEqual({
      currentPage: 10,
      status: 'reading',
      startedOn: '2026-12-13',
      finishedOn: null,
    })
  })

  it('последняя страница — книга прочитана', () => {
    expect(
      applyPageUpdate({ ...base, status: 'reading', startedOn: '2026-12-01' }, 250, '2026-12-13'),
    ).toEqual({
      currentPage: 200,
      status: 'done',
      startedOn: '2026-12-01',
      finishedOn: '2026-12-13',
    })
  })
})

describe('applyStatusChange', () => {
  it('«прочитал» дописывает страницы и дату', () => {
    expect(
      applyStatusChange(
        { startedOn: '2026-12-01', finishedOn: null, totalPages: 320, currentPage: 100 },
        'done',
        '2026-12-13',
      ),
    ).toEqual({ status: 'done', startedOn: '2026-12-01', finishedOn: '2026-12-13', currentPage: 320 })
  })

  it('возврат в «читаю» снимает дату окончания', () => {
    expect(
      applyStatusChange(
        { startedOn: '2026-12-01', finishedOn: '2026-12-10', totalPages: 320, currentPage: 320 },
        'reading',
        '2026-12-13',
      ).finishedOn,
    ).toBeNull()
  })
})
