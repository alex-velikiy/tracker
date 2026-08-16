import { addDaysToDate, currentDate, startOfIsoWeek } from '@/lib/dates/day'
import { listEntriesFrom } from '@/lib/db/entries'
import { planDayClosing, type ClosingTask } from '@/lib/scoring/day-closing'
import { createClient } from '@/lib/supabase/server'
import type { Task, UserSettings } from '@/lib/types/domain'

export type ClosingResult =
  | {
      ok: true
      daysClosed: number
      /** Сколько записей реально легло: меньше запланированного означает, что
       *  часть дней уже закрыло другое устройство. */
      inserted: number
      missedCount: number
      restCount: number
      /** Суммарный минус за закрытые дни — цифра, которую пользователь увидит. */
      xpLost: number
    }
  | { ok: false; message: string }

function toClosingTasks(tasks: readonly Task[]): ClosingTask[] {
  return tasks
    .filter(
      (task) =>
        task.kind === 'daily' &&
        task.isActive &&
        task.archivedAt === null &&
        task.xpMiss !== null,
    )
    .map((task) => ({
      id: task.id,
      sphereId: task.sphereId,
      createdDate: task.createdDate,
      xpMiss: task.xpMiss ?? 0,
      restDaysPerWeek: task.restDaysPerWeek,
    }))
}

/**
 * Закрывает пропущенные дни. Вызывается при загрузке дашборда — настоящего
 * крона в полночь нет и не требуется.
 *
 * Ошибка не пробрасывается наружу: если закрытие сломалось, пользователь всё
 * равно должен увидеть чек-лист и отметиться. Молча игнорировать её тоже
 * нельзя, поэтому она возвращается и показывается на дашборде.
 */
export async function closeDaysIfNeeded(input: {
  now: Date
  settings: UserSettings
  tasks: readonly Task[]
}): Promise<ClosingResult> {
  const { now, settings, tasks } = input

  const today = currentDate(now, settings.timezone, settings.dayCutoffHour)
  const lastProcessedDate = settings.lastProcessedDate

  // Первый запуск: писать нечего, но счётчик надо поставить.
  // Иначе — грузим хвост журнала начиная с понедельника первой незакрытой
  // недели: rest-дни считаются понедельными.
  const windowStart =
    lastProcessedDate === null
      ? today
      : startOfIsoWeek(addDaysToDate(lastProcessedDate, 1))

  const entries = await listEntriesFrom(windowStart)

  const plan = planDayClosing({
    today,
    lastProcessedDate,
    tasks: toClosingTasks(tasks),
    entries: entries.map((entry) => ({
      taskId: entry.taskId,
      date: entry.date,
      status: entry.status,
    })),
  })

  const counterUnchanged = plan.lastProcessedDate === lastProcessedDate
  const nothingToDo = plan.entries.length === 0 && counterUnchanged

  if (nothingToDo) {
    return { ok: true, daysClosed: 0, inserted: 0, missedCount: 0, restCount: 0, xpLost: 0 }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('close_days', {
    p_entries: plan.entries,
    p_last_processed: plan.lastProcessedDate,
  })

  if (error) return { ok: false, message: error.message }

  const missed = plan.entries.filter((entry) => entry.status === 'missed')

  return {
    ok: true,
    daysClosed: plan.daysClosed,
    inserted: data ?? 0,
    missedCount: missed.length,
    restCount: plan.entries.length - missed.length,
    xpLost: missed.reduce((total, entry) => total + entry.xpDelta, 0),
  }
}
