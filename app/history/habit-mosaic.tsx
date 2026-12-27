import { addDaysToDate, type IsoDate } from '@/lib/dates/day'
import type { DayStatus } from '@/lib/scoring/day'
import { completion, mosaicWeeks, type MosaicCell } from '@/lib/scoring/mosaic'
import type { Sphere, Task } from '@/lib/types/domain'
import { sphereColorVars } from '@/lib/ui/sphere-colors'

export const MOSAIC_WEEKS = 11

const CELL: Record<MosaicCell['mark'], string> = {
  full: 'fill-current',
  min: 'fill-current opacity-45',
  rest: 'fill-none stroke-line-strong',
  missed: 'fill-line',
  none: 'fill-line',
  before: 'fill-sunken',
  future: 'fill-none',
}

const STEP = 12
const SIZE = 10

function Cell({ x, y, mark, isToday = false }: { x: number; y: number; mark: MosaicCell['mark']; isToday?: boolean }) {
  // обводка рисуется внутрь клетки, чтобы не вылезать на соседей
  const inset = mark === 'rest' || isToday ? 0.75 : 0
  return (
    <rect
      x={x + inset}
      y={y + inset}
      width={SIZE - inset * 2}
      height={SIZE - inset * 2}
      rx={2.5}
      strokeWidth={mark === 'rest' || isToday ? 1.5 : 0}
      className={`${CELL[mark]} ${isToday ? 'stroke-ink' : ''}`}
    />
  )
}

/** Привычки мозаикой: столбик — неделя, квадрат — день. Полосы видны сразу. */
export function HabitMosaic({
  tasks,
  sphereById,
  statuses,
  today,
  closedThrough,
}: {
  tasks: readonly Task[]
  sphereById: ReadonlyMap<string, Sphere>
  statuses: ReadonlyMap<string, DayStatus>
  today: IsoDate
  closedThrough: IsoDate | null
}) {
  return (
    <>
      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tasks.map((task) => {
          const weeks = mosaicWeeks({ statuses, taskId: task.id, createdDate: task.createdDate, today, weeks: MOSAIC_WEEKS })
          const month = completion({
            statuses,
            taskId: task.id,
            createdDate: task.createdDate,
            from: addDaysToDate(today, -29),
            to: today,
            today,
            closedThrough,
          })
          return (
            <li key={task.id} className="card flex flex-col p-3.5" style={sphereColorVars(sphereById.get(task.sphereId)?.color ?? '#64748b')}>
              <p className="line-clamp-2 text-sm leading-snug font-semibold text-ink">{task.title}</p>
              <p className="mt-0.5 mb-3 text-xs text-muted">
                {month.percent === null ? 'пока без данных' : `${month.percent} % за 30 дней`}
              </p>
              <svg
                viewBox={`0 0 ${MOSAIC_WEEKS * STEP - (STEP - SIZE)} ${7 * STEP - (STEP - SIZE)}`}
                className="sphere-text mt-auto w-full"
                role="img"
                aria-label={`${task.title}: сделано ${month.full + month.min}, без отметки ${month.missed}, отдых ${month.rest} за 30 дней`}
              >
                {weeks.map((week, column) =>
                  week.map((cell, row) => (
                    <Cell key={cell.date} x={column * STEP} y={row * STEP} mark={cell.mark} isToday={cell.date === today} />
                  )),
                )}
              </svg>
            </li>
          )
        })}
      </ul>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 px-1 text-xs text-muted">
        {(
          [
            ['full', 'сделано'],
            ['min', 'минимум'],
            ['rest', 'отдых'],
            ['missed', 'без отметки'],
          ] as const
        ).map(([mark, label]) => (
          <li key={mark} className="flex items-center gap-1.5" style={sphereColorVars('#1baf7a')}>
            <svg viewBox="0 0 10 10" aria-hidden className="sphere-text size-3">
              <Cell x={0} y={0} mark={mark} />
            </svg>
            {label}
          </li>
        ))}
      </ul>
    </>
  )
}
