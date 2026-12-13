import { addDays } from 'date-fns'
import { formatInTimeZone } from 'date-fns-tz'

/**
 * Логика дней. Все функции принимают текущее время и таймзону явными
 * аргументами — никаких new Date() внутри, иначе тесты недетерминированны
 * (CLAUDE.md, раздел 9).
 */

/** Дата в формате 'YYYY-MM-DD'. */
export type IsoDate = string

/**
 * Календарная арифметика поверх 'YYYY-MM-DD'.
 *
 * Дата якорится на полночь UTC: в UTC нет перехода на летнее время, поэтому
 * «плюс сутки» здесь всегда ровно сутки. Если якорить на локальную полночь,
 * в день перевода часов сдвиг на день может дать ту же дату или перескочить
 * через одну.
 */
export function addDaysToDate(date: IsoDate, days: number): IsoDate {
  const [year, month, day] = date.split('-').map(Number)
  const anchored = new Date(Date.UTC(year, month - 1, day))
  return formatInTimeZone(addDays(anchored, days), 'UTC', 'yyyy-MM-dd')
}

/**
 * Понедельник недели, в которую попадает дата.
 *
 * Нужен для счётчика rest-дней: лимит недельный и сбрасывается в понедельник.
 * День недели читается в UTC, потому что дата заякорена на полночь UTC —
 * date-fns startOfWeek смотрел бы на локальную зону процесса и в зонах западнее
 * UTC уехал бы на день назад.
 */
export function startOfIsoWeek(date: IsoDate): IsoDate {
  const [year, month, day] = date.split('-').map(Number)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  // getUTCDay: 0 — воскресенье. Приводим к «сколько дней прошло с понедельника».
  const sinceMonday = (weekday + 6) % 7

  return addDaysToDate(date, -sinceMonday)
}

/**
 * Даты в формате 'YYYY-MM-DD' сравниваются как строки: лексикографический
 * порядок здесь совпадает с хронологическим.
 */
export function isBefore(a: IsoDate, b: IsoDate): boolean {
  return a < b
}

export function maxDate(a: IsoDate, b: IsoDate): IsoDate {
  return a > b ? a : b
}

/**
 * К какому дню относится момент `now` для пользователя.
 *
 * `dayCutoffHour` сдвигает границу суток: при значении 4 действие в 01:30
 * относится к предыдущему дню. Полночь как граница наказывала бы за поздний
 * отбой дважды — сначала не успел отметить, потом получил пропуск.
 *
 * Считается по «настенным» часам пользователя, а не сдвигом самого момента.
 * Сдвиг момента на cutoff часов ломается в день перевода часов: пересекая
 * границу DST, он вычитает на час больше или меньше, чем показывают часы,
 * и день переключается не тогда, когда пользователь этого ждёт.
 */
export function currentDate(
  now: Date,
  timezone: string,
  dayCutoffHour: number,
): IsoDate {
  const date = formatInTimeZone(now, timezone, 'yyyy-MM-dd')
  const hour = Number(formatInTimeZone(now, timezone, 'H'))

  return hour >= dayCutoffHour ? date : addDaysToDate(date, -1)
}

/**
 * Сколько дней от `from` до `to`: положительное, если `to` позже. Обе даты
 * якорятся на полночь UTC, поэтому переход на летнее время не даёт дробных суток.
 */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  const [fy, fm, fd] = from.split('-').map(Number)
  const [ty, tm, td] = to.split('-').map(Number)
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000)
}
