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
  /** Сколько XP стоит текущий уровень целиком. */
  levelSize: number
  /** Заполненность текущего уровня, 0..100. */
  percent: number
}

export type LevelCurve = {
  /** Стоимость самого первого уровня. */
  xpPerLevel: number
  /** На сколько процентов дорожает каждый следующий уровень. 0 — все равны. */
  levelGrowthPercent: number
}

/**
 * Предохранитель от бесконечного цикла. При нулевом росте уровни линейны, и
 * достаточно большой XP иначе крутил бы перебор очень долго.
 */
const MAX_LEVEL = 500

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
 * Сколько XP стоит переход с уровня `level` на следующий.
 *
 * Стоимость растёт геометрически: при 20 процентах она удваивается примерно
 * каждые четыре уровня. Линейный рост дал бы почти неотличимые уровни в
 * начале, а к концу сезона всё равно упёрся бы в потолок.
 */
export function levelCost(curve: LevelCurve, level: number): number {
  const multiplier = Math.pow(1 + curve.levelGrowthPercent / 100, level)

  // Не меньше единицы: иначе уровень можно было бы взять за ноль XP.
  return Math.max(1, Math.round(curve.xpPerLevel * multiplier))
}

/** Сколько XP суммарно нужно, чтобы достичь уровня `level`. */
export function levelThreshold(curve: LevelCurve, level: number): number {
  let total = 0
  for (let i = 0; i < level; i += 1) total += levelCost(curve, i)
  return total
}

/**
 * Прогресс сферы.
 *
 * Пол по XP обрезает только отображение: в журнал записи пишутся честные, а
 * вниз показатель не проваливается. Без пола пользователь после плохой недели
 * видит −300, понимает, что выкапываться месяц, и перестаёт открывать
 * приложение (CLAUDE.md, раздел 5).
 */
export function sphereProgress(input: {
  rawXp: number
  hpFloor: number
  xpPerLevel: number
  levelGrowthPercent: number
}): SphereProgress {
  const { rawXp, hpFloor } = input
  const curve: LevelCurve = {
    xpPerLevel: input.xpPerLevel,
    levelGrowthPercent: input.levelGrowthPercent,
  }

  const displayXp = Math.max(rawXp, hpFloor)
  const positiveXp = Math.max(0, displayXp)

  // Идём по уровням, пока хватает XP на следующий. Уровней здесь десятки,
  // а не тысячи, поэтому перебор дешевле обратной формулы с логарифмом,
  // которая после округления стоимостей всё равно расходится с ней.
  let level = 0
  let spent = 0

  while (level < MAX_LEVEL) {
    const cost = levelCost(curve, level)
    if (positiveXp - spent < cost) break

    spent += cost
    level += 1
  }

  const levelSize = levelCost(curve, level)

  return {
    rawXp,
    displayXp,
    isAtFloor: rawXp < hpFloor,
    level,
    intoLevel: positiveXp - spent,
    levelSize,
    percent: Math.round(((positiveXp - spent) / levelSize) * 100),
  }
}
