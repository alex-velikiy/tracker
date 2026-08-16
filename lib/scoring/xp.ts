/**
 * Расчёт XP и уровней. Чистые функции без обращений к БД — компоненты не
 * считают XP сами (CLAUDE.md, раздел 9).
 */

export type SphereProgress = {
  /** Честная сумма по журналу, без обрезки. */
  rawXp: number
  /** То, что показывается пользователю: не ниже пола сферы. */
  displayXp: number
  /** Пол сработал — сумма по журналу ушла ниже. */
  isAtFloor: boolean
  level: number
  /** Сколько XP набрано внутри текущего уровня. */
  intoLevel: number
  /** Размер уровня в XP. */
  levelSize: number
  /** Заполненность текущего уровня, 0..100. */
  percent: number
}

/** Сумма изменений по журналу. */
export function sumXp(entries: readonly { xpDelta: number }[]): number {
  return entries.reduce((total, entry) => total + entry.xpDelta, 0)
}

/** XP по сферам одним проходом. */
export function xpBySphere(
  entries: readonly { sphereId: string; xpDelta: number }[],
): Map<string, number> {
  const totals = new Map<string, number>()

  for (const entry of entries) {
    totals.set(entry.sphereId, (totals.get(entry.sphereId) ?? 0) + entry.xpDelta)
  }

  return totals
}

/**
 * Прогресс сферы.
 *
 * Пол по XP обрезает только отображение: в журнал записи пишутся честные, а
 * вниз показатель не проваливается. Без пола пользователь после плохой недели
 * видит −300, понимает, что выкапываться месяц, и перестаёт открывать
 * приложение (CLAUDE.md, раздел 5).
 */
export function sphereProgress(
  rawXp: number,
  xpPerLevel: number,
  hpFloor: number,
): SphereProgress {
  const displayXp = Math.max(rawXp, hpFloor)
  const positiveXp = Math.max(0, displayXp)

  const level = Math.floor(positiveXp / xpPerLevel)
  const intoLevel = positiveXp - level * xpPerLevel

  return {
    rawXp,
    displayXp,
    isAtFloor: rawXp < hpFloor,
    level,
    intoLevel,
    levelSize: xpPerLevel,
    percent: Math.round((intoLevel / xpPerLevel) * 100),
  }
}
