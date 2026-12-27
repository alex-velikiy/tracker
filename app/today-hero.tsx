import { Icon } from '@/components/icons'
import { Ring } from '@/components/ring'
import { formatLongDate } from '@/lib/format/date'
import { formatDelta } from '@/lib/format/status'
import { dayLine, type WeekDay } from '@/lib/home/week'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const
const WEEKDAYS_FULL = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'] as const

function WeekCircle({ day }: { day: WeekDay }) {
  const complete = day.total > 0 && day.done === day.total
  const number = Number(day.date.slice(8))
  const label =
    day.state === 'future'
      ? formatLongDate(day.date)
      : `${formatLongDate(day.date)}: ${day.done} из ${day.total}`

  return (
    <li className="flex flex-col items-center gap-1.5">
      <span className={`text-[11px] ${day.state === 'today' ? 'font-semibold text-ink' : 'text-muted'}`}>
        {WEEKDAYS[day.weekday]}
      </span>
      {complete ? (
        <span className="grid size-9 place-items-center rounded-full bg-good text-on-accent">
          <Icon name="check" className="size-4.5" />
        </span>
      ) : (
        <Ring percent={day.percent} size={36} stroke={3.5} className="text-good">
          <span
            className={`text-xs tabular-nums ${
              day.state === 'today' ? 'font-bold text-ink' : day.state === 'future' ? 'text-faint' : 'text-ink-2'
            }`}
          >
            {number}
          </span>
        </Ring>
      )}
      <span className="sr-only">{label}</span>
    </li>
  )
}

/**
 * Верх главной: где я сегодня и как идёт неделя — одним взглядом, без чтения.
 */
export function TodayHero({
  week,
  done,
  total,
  todayXp,
  level,
  levelPercent,
  seasonXp,
  perfect,
}: {
  week: readonly WeekDay[]
  done: number
  total: number
  todayXp: number
  level: number
  levelPercent: number
  seasonXp: number
  perfect: { thisWeek: number; streak: number }
}) {
  const today = week.find((day) => day.state === 'today')
  const percent = total === 0 ? 0 : (done / total) * 100

  return (
    <section className="card p-4 sm:p-5">
      <div className="sm:flex sm:items-center sm:gap-8">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <Ring percent={percent} size={88} stroke={9} className="text-good">
            <span className="text-center leading-none">
              <span className="text-2xl font-bold tabular-nums text-ink">{done}</span>
              <span className="mt-0.5 block text-[11px] text-muted">из {total}</span>
            </span>
          </Ring>
          <div className="min-w-0 flex-1">
            {today ? (
              <h1 className="text-xl leading-tight font-bold text-ink first-letter:uppercase">
                {WEEKDAYS_FULL[today.weekday]}
              </h1>
            ) : null}
            <p className="mt-1 text-sm text-ink-2">
              {today ? `${formatLongDate(today.date)}. ` : ''}
              {dayLine(done, total)}
            </p>
            <p className="mt-1 text-xs text-muted">
              <span className={todayXp < 0 ? 'text-warn' : todayXp > 0 ? 'font-semibold text-good' : ''}>
                {formatDelta(todayXp)} XP
              </span>{' '}
              сегодня
              {perfect.streak > 1 ? ` · идеальных дней подряд: ${perfect.streak}` : ''}
            </p>
          </div>
        </div>

        <ol className="mt-4 flex justify-between gap-1 sm:mt-0 sm:gap-2.5" aria-label="Эта неделя">
          {week.map((day) => (
            <WeekCircle key={day.date} day={day} />
          ))}
        </ol>
      </div>

      <div className="mt-4 flex items-center gap-3 border-t border-line pt-3.5">
        <span className="shrink-0 text-sm font-semibold text-ink">Уровень {level}</span>
        <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-line">
          <span className="block h-full rounded-full bg-accent" style={{ width: `${levelPercent}%` }} />
        </span>
        <span className="shrink-0 text-xs tabular-nums text-muted">{formatDelta(seasonXp)} XP за сезон</span>
      </div>
    </section>
  )
}
