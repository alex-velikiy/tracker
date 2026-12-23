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
  'rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'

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
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/settings" />

      <div className="mt-8 space-y-2">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">
          Настройки
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">{user.email}</p>
      </div>

      {settings ? (
        <>
          <section className="mt-8">
            <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Время
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Сейчас у вас {localTime}, приложение считает это днём {today}.
            </p>

            <div className="mt-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <SettingsForm settings={settings} timezones={listTimezones()} />
            </div>

            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Прошлое не пересчитывается: у каждой записи журнала дата
              зафиксирована в момент события. Переезд в другую страну не
              перекроит историю задним числом.
            </p>
          </section>

          <ClaudePanel timezone={settings.timezone} />

          <section className="mt-10">
            <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Экспорт
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Данные ваши и должны уметь уезжать из приложения.
            </p>

            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  JSON
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Всё целиком: настройки, сезоны, сферы, события и журнал без
                  сокращений.
                </p>
                <a href="/export/json" download className={`${downloadClass} mt-3 inline-block`}>
                  Скачать JSON
                </a>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  CSV
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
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
        <p className="mt-8 rounded-xl border border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Настройки не найдены. Они создаются при регистрации — если пропали,
          это баг.
        </p>
      )}
    </main>
  )
}
