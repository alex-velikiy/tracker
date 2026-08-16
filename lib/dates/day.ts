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
