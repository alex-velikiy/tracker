import { currentDate } from '@/lib/dates/day'
import { loadExportData } from '@/lib/db/export'
import { buildDump, exportFileName } from '@/lib/export/dump'
import { requireUser } from '@/lib/supabase/auth'

/**
 * Полная выгрузка в JSON: настройки, сезоны, сферы, события и весь журнал.
 *
 * Никакого кэширования: это персональные данные, и промежуточный кэш их
 * запоминать не должен.
 */
export async function GET() {
  await requireUser()

  const data = await loadExportData()
  const now = new Date()

  const dump = buildDump({
    exportedAt: now.toISOString(),
    ...data,
  })

  const date = currentDate(
    now,
    data.settings?.timezone ?? 'UTC',
    data.settings?.dayCutoffHour ?? 4,
  )

  return new Response(JSON.stringify(dump, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${exportFileName('json', date)}"`,
      'Cache-Control': 'no-store',
    },
  })
}
