import type { NextRequest } from 'next/server'

import { currentDate } from '@/lib/dates/day'
import { loadExportData } from '@/lib/db/export'
import { toCsvFile, type CsvDelimiter } from '@/lib/export/csv'
import { buildJournalRows, exportFileName, JOURNAL_COLUMNS } from '@/lib/export/dump'
import { requireUser } from '@/lib/supabase/auth'

/**
 * Журнал в CSV.
 *
 * Разделитель выбирается параметром: Excel в русской локали разбирает как
 * таблицу только точку с запятой, а запятая нужна для pandas, Google Sheets и
 * прочего, что следует RFC 4180. Угадывать за пользователя не нужно — пусть
 * будет две ссылки.
 */
export async function GET(request: NextRequest) {
  await requireUser()

  const delimiter: CsvDelimiter =
    request.nextUrl.searchParams.get('delimiter') === 'comma' ? ',' : ';'

  const data = await loadExportData()
  const now = new Date()

  const rows = buildJournalRows({
    entries: data.entries,
    spheres: data.spheres,
    tasks: data.tasks,
    seasons: data.seasons,
  })

  const date = currentDate(
    now,
    data.settings?.timezone ?? 'UTC',
    data.settings?.dayCutoffHour ?? 4,
  )

  return new Response(toCsvFile(rows, JOURNAL_COLUMNS, delimiter), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${exportFileName('csv', date)}"`,
      'Cache-Control': 'no-store',
    },
  })
}
