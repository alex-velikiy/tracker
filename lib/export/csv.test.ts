import { describe, expect, it } from 'vitest'

import { toCsv, toCsvFile, UTF8_BOM, type CsvColumn } from '@/lib/export/csv'

type Row = { name: string; xp: number; note: string | null }

const columns: CsvColumn<Row>[] = [
  { key: 'name', header: 'Событие', value: (row) => row.name },
  { key: 'xp', header: 'XP', value: (row) => row.xp },
  { key: 'note', header: 'Заметка', value: (row) => row.note },
]

describe('toCsv', () => {
  it('пишет заголовок даже без строк', () => {
    expect(toCsv([], columns)).toBe('Событие;XP;Заметка\r\n')
  })

  it('разделяет строки CRLF, как требует RFC', () => {
    const csv = toCsv([{ name: 'Бег', xp: 10, note: null }], columns)
    expect(csv).toBe('Событие;XP;Заметка\r\nБег;10;\r\n')
  })

  it('пустые значения оставляет пустыми, а не словом null', () => {
    const csv = toCsv([{ name: 'Бег', xp: 0, note: null }], columns)
    expect(csv).not.toContain('null')
    expect(csv).toContain('Бег;0;')
  })

  it('берёт в кавычки поле с разделителем', () => {
    const csv = toCsv([{ name: 'Бег; быстро', xp: 10, note: null }], columns)
    expect(csv).toContain('"Бег; быстро"')
  })

  it('не берёт в кавычки запятую, когда разделитель — точка с запятой', () => {
    const csv = toCsv([{ name: 'Бег, быстро', xp: 10, note: null }], columns)
    expect(csv).toContain('Бег, быстро;')
    expect(csv).not.toContain('"Бег, быстро"')
  })

  it('удваивает кавычки внутри поля', () => {
    const csv = toCsv([{ name: 'Бег "лёгкий"', xp: 10, note: null }], columns)
    expect(csv).toContain('"Бег ""лёгкий"""')
  })

  it('берёт в кавычки перенос строки', () => {
    const csv = toCsv([{ name: 'Бег', xp: 10, note: 'первая\nвторая' }], columns)
    expect(csv).toContain('"первая\nвторая"')
  })

  it('умеет запятую как разделитель', () => {
    const csv = toCsv([{ name: 'Бег', xp: 10, note: null }], columns, ',')
    expect(csv).toBe('Событие,XP,Заметка\r\nБег,10,\r\n')
  })

  it('при запятой экранирует запятую, а точку с запятой оставляет', () => {
    const csv = toCsv([{ name: 'Бег, быстро; очень', xp: 1, note: null }], columns, ',')
    expect(csv).toContain('"Бег, быстро; очень"')
  })

  it('сохраняет отрицательные числа', () => {
    const csv = toCsv([{ name: 'Алкоголь', xp: -20, note: null }], columns)
    expect(csv).toContain('Алкоголь;-20;')
  })
})

describe('toCsvFile', () => {
  it('начинается с BOM, иначе Excel испортит кириллицу', () => {
    const file = toCsvFile([{ name: 'Бег', xp: 10, note: null }], columns)

    expect(file.startsWith(UTF8_BOM)).toBe(true)
    expect(file.charCodeAt(0)).toBe(0xfeff)
  })

  it('после BOM идёт обычный CSV', () => {
    const file = toCsvFile([], columns)
    expect(file.slice(1)).toBe(toCsv([], columns))
  })
})
