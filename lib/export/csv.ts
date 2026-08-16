/**
 * Сериализация CSV по RFC 4180.
 *
 * Своя реализация вместо зависимости: правила экранирования умещаются в
 * двадцать строк, а требования у нас специфические — BOM и выбор разделителя.
 */

export type CsvColumn<T> = {
  key: string
  header: string
  value: (row: T) => string | number | null | undefined
}

/**
 * Excel в русской локали разбирает как таблицу только файл с точкой с запятой:
 * при запятой всё уезжает в один столбец. Запятая при этом остаётся
 * стандартом RFC и нужна для pandas, Google Sheets и прочих инструментов.
 */
export type CsvDelimiter = ',' | ';'

const CRLF = '\r\n'

/** Кавычки нужны, только если поле их требует — иначе файл раздувается. */
function escapeCell(raw: string | number | null | undefined, delimiter: string): string {
  if (raw === null || raw === undefined) return ''

  const value = String(raw)
  const needsQuotes =
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r')

  if (!needsQuotes) return value

  return `"${value.replaceAll('"', '""')}"`
}

export function toCsv<T>(
  rows: readonly T[],
  columns: readonly CsvColumn<T>[],
  delimiter: CsvDelimiter = ';',
): string {
  const lines = [
    columns.map((column) => escapeCell(column.header, delimiter)).join(delimiter),
    ...rows.map((row) =>
      columns
        .map((column) => escapeCell(column.value(row), delimiter))
        .join(delimiter),
    ),
  ]

  return lines.join(CRLF) + CRLF
}

/**
 * Без BOM Excel читает UTF-8 как cp1251, и кириллица превращается в мусор.
 * Другие парсеры BOM пропускают, так что он безопасен.
 */
export const UTF8_BOM = '﻿'

export function toCsvFile<T>(
  rows: readonly T[],
  columns: readonly CsvColumn<T>[],
  delimiter: CsvDelimiter = ';',
): string {
  return UTF8_BOM + toCsv(rows, columns, delimiter)
}
