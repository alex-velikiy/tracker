/**
 * Supabase отдаёт не больше 1000 строк за запрос (max_rows) и делает это молча:
 * лишнее просто обрезается, ошибки нет. Журнал привычек перерастает этот предел
 * за несколько месяцев, и тогда сегодняшние отметки пропадали из выборки —
 * кнопка «Сделал» срабатывала, а на экране ничего не менялось.
 *
 * Поэтому всё, что растёт со временем, читается страницами. Порядок у запроса
 * обязан быть однозначным (дата + id), иначе страницы могут перекрыться.
 */
export const PAGE_SIZE = 1000

type PageResult<T> = { data: T[] | null; error: { message: string } | null }

export async function fetchAllPages<T>(
  page: (from: number, to: number) => PromiseLike<PageResult<T>>,
  errorPrefix: string,
): Promise<T[]> {
  const rows: T[] = []

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1)
    if (error) throw new Error(`${errorPrefix}: ${error.message}`)

    const chunk = data ?? []
    rows.push(...chunk)
    if (chunk.length < PAGE_SIZE) return rows
  }
}
