import type { Metadata } from 'next'
import Link from 'next/link'

import { DiaryForm } from '@/app/diary/diary-form'
import { DiaryItem } from '@/app/diary/diary-item'
import { Nav } from '@/components/nav'
import { TextInput } from '@/components/ui/form'
import { currentDate } from '@/lib/dates/day'
import { listDiary } from '@/lib/db/diary'
import { getUserSettings } from '@/lib/db/spheres'
import { diaryDays, firstDays, searchDiary } from '@/lib/diary/view'
import { formatLongDate } from '@/lib/format/date'
import { pluralize } from '@/lib/format/plural'
import { requireUser } from '@/lib/supabase/auth'
import { WEEKDAY_LONG } from '@/lib/training/program'
import { isoWeekday } from '@/lib/training/today'

export const metadata: Metadata = {
  title: 'Дневник — Tracker',
}

const DAYS_STEP = 30

const VIEWS = [
  { key: '', label: 'Все' },
  { key: 'me', label: 'Мои слова' },
  { key: 'claude', label: 'Наблюдения' },
] as const

type Params = { q?: string | string[]; who?: string | string[]; days?: string | string[]; archive?: string | string[] }

/** Дневник: свежие дни сверху, поиск по словам. Пустые дни не показываем: это не долг. */
export default async function DiaryPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireUser()
  const [params, settings, all] = await Promise.all([searchParams, getUserSettings(), listDiary()])
  const today = currentDate(new Date(), settings?.timezone ?? 'UTC', settings?.dayCutoffHour ?? 4)
  const year = today.slice(0, 4)

  const query = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : ''
  const who = params.who === 'me' || params.who === 'claude' ? params.who : ''
  const archive = params.archive === '1'
  const count = Math.min(Math.max(Number(params.days) || DAYS_STEP, DAYS_STEP), 10_000)

  const live = all.filter((entry) => entry.archivedAt === null)
  const archivedCount = all.length - live.length
  const source = archive ? all.filter((entry) => entry.archivedAt !== null) : live
  const found = searchDiary(source, { query, author: who === '' ? undefined : who })
  const { shown, left } = firstDays(diaryDays(found), count)

  const href = (next: { who?: string; days?: number; archive?: boolean; q?: string }) => {
    const search = new URLSearchParams()
    const q = next.q ?? query
    const author = next.who ?? who
    if (q) search.set('q', q)
    if (author) search.set('who', author)
    if (next.archive ?? archive) search.set('archive', '1')
    if (next.days) search.set('days', String(next.days))
    const text = search.toString()
    return text ? `/diary?${text}` : '/diary'
  }

  return (
    <main className="page">
      <Nav current="/diary" />
      <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">{archive ? 'Убранные записи' : 'Дневник'}</h1>
      {archive ? (
        <Link href="/diary" className="mt-1 inline-block py-1 text-sm text-accent">
          Назад к дневнику
        </Link>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">Что происходило по дням. Можно писать здесь или рассказать Claude в чате.</p>
          <section className="card mt-4 p-4">
            <DiaryForm today={today} />
          </section>
        </>
      )}

      {source.length > 0 ? (
        <div className="mt-6 space-y-3">
          <form action="/diary" className="flex gap-2">
            {who ? <input type="hidden" name="who" value={who} /> : null}
            {archive ? <input type="hidden" name="archive" value="1" /> : null}
            <TextInput key={query} type="search" name="q" defaultValue={query} placeholder="Найти в записях" aria-label="Найти в записях" maxLength={100} />
            <button type="submit" className="shrink-0 rounded-xl border border-line-strong px-4 text-sm text-ink-2 hover:bg-sunken">
              Найти
            </button>
          </form>
          <div className="flex flex-wrap items-center gap-2">
            {VIEWS.map((view) => (
              <Link
                key={view.key}
                href={href({ who: view.key })}
                aria-current={who === view.key ? 'true' : undefined}
                className={`rounded-full px-3 py-1.5 text-sm ${who === view.key ? 'bg-accent font-medium text-on-accent' : 'bg-surface text-ink-2 hover:bg-sunken'}`}
              >
                {view.label}
              </Link>
            ))}
          </div>
          {query ? (
            <p className="text-sm text-muted">
              {found.length > 0 ? `Нашлось: ${pluralize(found.length, 'запись', 'записи', 'записей')}.` : 'Ничего не нашлось.'}{' '}
              <Link href={href({ q: '' })} className="text-accent">
                Сбросить поиск
              </Link>
            </p>
          ) : null}
        </div>
      ) : null}

      {shown.map((day) => (
        <section key={day.date} className="mt-6">
          <h2 className="text-sm font-semibold text-ink">
            {day.date === today ? 'Сегодня, ' : ''}
            {formatLongDate(day.date, year)}
            <span className="font-normal text-muted"> · {WEEKDAY_LONG[isoWeekday(day.date) - 1]}</span>
          </h2>
          <ul className="mt-2 space-y-2">
            {day.entries.map((entry) => (
              <DiaryItem key={entry.id} entry={entry} today={today} />
            ))}
          </ul>
        </section>
      ))}

      {shown.length === 0 && !query ? (
        <p className="mt-6 text-sm text-muted">{archive ? 'Здесь пусто.' : who === '' ? 'Записей пока нет. Хватит и одной строки.' : 'Таких записей пока нет.'}</p>
      ) : null}

      {left > 0 ? (
        <Link
          href={href({ days: count + DAYS_STEP })}
          scroll={false}
          className="mt-6 block rounded-xl border border-line-strong py-3 text-center text-sm text-ink-2 hover:bg-sunken"
        >
          Показать раньше, ещё {pluralize(left, 'день', 'дня', 'дней')}
        </Link>
      ) : null}
      {!archive && archivedCount > 0 ? (
        <Link href="/diary?archive=1" className="mt-6 inline-block py-2 text-sm text-muted">
          Убранные записи: {archivedCount}
        </Link>
      ) : null}
    </main>
  )
}
