import type { Metadata } from 'next'

import { ClaudePanel } from '@/app/settings/claude-panel'
import { SettingsForm } from '@/app/settings/settings-form'
import { Nav } from '@/components/nav'
import { currentDate } from '@/lib/dates/day'
import { getUserSettings } from '@/lib/db/spheres'
import { requireUser } from '@/lib/supabase/auth'
import { listTimezones } from '@/lib/validation/settings'

export const metadata: Metadata = {
  title: 'Настройки — Tracker',
}

const downloadClass =
  'rounded-xl border border-line-strong px-3 py-2 text-sm text-ink-2 transition-colors hover:bg-sunken'

export default async function SettingsPage() {
  const user = await requireUser()
  const settings = await getUserSettings()

  const now = new Date()
  const today = settings
    ? currentDate(now, settings.timezone, settings.dayCutoffHour)
    : null

  const localTime = settings
    ? new Intl.DateTimeFormat('ru-RU', {
        timeZone: settings.timezone,
        hour: '2-digit',
        minute: '2-digit',
      }).format(now)
    : null

  return (
    <main className="page">
      <Nav current="/settings" />

      <div className="mt-1 space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Настройки
        </h1>
        <p className="text-sm text-muted">{user.email}</p>
      </div>

      {settings ? (
        <>
          <section className="mt-8">
            <h2 className="font-semibold text-ink">
              Время
            </h2>
            <p className="mt-1 text-xs text-muted">
              Сейчас у вас {localTime}, приложение считает это днём {today}.
            </p>

            <div className="card mt-4 p-4">
              <SettingsForm settings={settings} timezones={listTimezones()} />
            </div>

            <p className="mt-3 text-xs text-muted">
              Прошлое не пересчитывается: у каждой записи журнала дата
              зафиксирована в момент события. Переезд в другую страну не
              перекроит историю задним числом.
            </p>
          </section>

          <ClaudePanel timezone={settings.timezone} />

          <section className="mt-10">
            <h2 className="font-semibold text-ink">
              Экспорт
            </h2>
            <p className="mt-1 text-xs text-muted">
              Данные ваши и должны уметь уезжать из приложения.
            </p>

            <div className="mt-4 space-y-4">
              <div className="card p-4">
                <h3 className="text-sm font-medium text-ink">
                  JSON
                </h3>
                <p className="mt-1 text-xs text-muted">
                  Всё целиком: настройки, сезоны, сферы, события и журнал без
                  сокращений.
                </p>
                <a href="/export/json" download className={`${downloadClass} mt-3 inline-block`}>
                  Скачать JSON
                </a>
              </div>

              <div className="card p-4">
                <h3 className="text-sm font-medium text-ink">
                  CSV
                </h3>
                <p className="mt-1 text-xs text-muted">
                  Журнал таблицей: дата, сфера, событие, статус, XP. Excel в
                  русской локали понимает только вариант с точкой с запятой,
                  остальные инструменты — оба.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a href="/export/csv" download className={downloadClass}>
                    Скачать для Excel
                  </a>
                  <a
                    href="/export/csv?delimiter=comma"
                    download
                    className={downloadClass}
                  >
                    Скачать с запятой
                  </a>
                </div>
              </div>
            </div>
          </section>
        </>
      ) : (
        <p className="card mt-8 px-4 py-8 text-center text-sm text-muted">
          Настройки не найдены. Они создаются при регистрации — если пропали,
          это баг.
        </p>
      )}
    </main>
  )
}
