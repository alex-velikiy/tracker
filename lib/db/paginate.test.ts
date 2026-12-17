import { describe, expect, it } from 'vitest'

import { fetchAllPages, PAGE_SIZE } from './paginate'

function fakeTable(total: number) {
  const calls: Array<[number, number]> = []
  const rows = Array.from({ length: total }, (_, i) => i)
  const page = async (from: number, to: number) => {
    calls.push([from, to])
    return { data: rows.slice(from, to + 1), error: null }
  }
  return { page, calls }
}

describe('fetchAllPages', () => {
  it('собирает все строки, если их больше лимита', async () => {
    const { page, calls } = fakeTable(PAGE_SIZE * 2 + 5)
    const rows = await fetchAllPages(page, 'x')
    expect(rows).toHaveLength(PAGE_SIZE * 2 + 5)
    expect(rows.at(-1)).toBe(PAGE_SIZE * 2 + 4)
    expect(calls).toHaveLength(3)
  })

  it('делает один запрос, если строк меньше лимита', async () => {
    const { page, calls } = fakeTable(10)
    expect(await fetchAllPages(page, 'x')).toHaveLength(10)
    expect(calls).toEqual([[0, PAGE_SIZE - 1]])
  })

  it('делает ещё один пустой запрос, если строк ровно на страницу', async () => {
    const { page, calls } = fakeTable(PAGE_SIZE)
    expect(await fetchAllPages(page, 'x')).toHaveLength(PAGE_SIZE)
    expect(calls).toHaveLength(2)
  })

  it('пробрасывает ошибку с понятным началом', async () => {
    const page = async () => ({ data: null, error: { message: 'boom' } })
    await expect(fetchAllPages(page, 'Не удалось загрузить журнал')).rejects.toThrow(
      'Не удалось загрузить журнал: boom',
    )
  })
})
