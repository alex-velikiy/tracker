import { addDaysToDate, type IsoDate } from '@/lib/dates/day'
import { weekStartFor } from '@/lib/plan/view'

/**
 * План текстом. Цели с шагами удобнее один раз написать (или взять готовый
 * текст), чем вбивать по одной строке в формы:
 *
 *   Цель: Вес 80 кг
 *   Зачем: сильнее и выносливее
 *   Срок: 30.06.2027
 *   Показатель: Вес
 *   Неделя: тренироваться 4 раза по программе
 *   Сегодня: взвеситься утром
 *
 *   Без цели
 *   Завтра: разобрать почту
 *
 * Строки «Неделя / След. неделя / Сегодня / Завтра» относятся к последней цели
 * выше. «Без цели» начинает блок, где пункты ни к чему не привязаны. Пустые
 * строки и строки с # пропускаются. Здесь только разбор; даты считаются от
 * переданного «сегодня», а запись в базу делает Server Action.
 */

export const IMPORT_LIMITS = {
  goals: 10,
  items: 60,
  goalTitle: 120,
  why: 500,
  itemTitle: 200,
} as const

export type ImportedItem = {
  title: string
  scope: 'day' | 'week'
  date: IsoDate
}

export type ImportedGoal = {
  title: string
  why: string | null
  targetDate: IsoDate | null
  metricName: string | null
  items: ImportedItem[]
}

export type ImportResult =
  | { ok: true; goals: ImportedGoal[]; looseItems: ImportedItem[] }
  | { ok: false; errors: string[] }

type ItemKey = 'week' | 'nextWeek' | 'today' | 'tomorrow'

const KEYS: ReadonlyArray<readonly [RegExp, string]> = [
  [/^цель$/, 'goal'],
  [/^зачем$/, 'why'],
  [/^срок$/, 'deadline'],
  [/^показатель$/, 'metric'],
  [/^(неделя|на неделе|эта неделя)$/, 'week'],
  [/^(след\.? неделя|следующая неделя)$/, 'nextWeek'],
  [/^сегодня$/, 'today'],
  [/^завтра$/, 'tomorrow'],
]

function parseDeadline(raw: string): IsoDate | null {
  const value = raw.trim()
  let year: number
  let month: number
  let day: number

  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  const ru = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(value)
  if (iso) {
    year = Number(iso[1])
    month = Number(iso[2])
    day = Number(iso[3])
  } else if (ru) {
    day = Number(ru[1])
    month = Number(ru[2])
    year = Number(ru[3])
  } else {
    return null
  }

  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` as IsoDate
}

function itemFor(key: ItemKey, title: string, today: IsoDate): ImportedItem {
  switch (key) {
    case 'week':
      return { title, scope: 'week', date: weekStartFor(today) }
    case 'nextWeek':
      return { title, scope: 'week', date: addDaysToDate(weekStartFor(today), 7) }
    case 'today':
      return { title, scope: 'day', date: today }
    case 'tomorrow':
      return { title, scope: 'day', date: addDaysToDate(today, 1) }
  }
}

export function parsePlanText(text: string, today: IsoDate): ImportResult {
  const errors: string[] = []
  const goals: ImportedGoal[] = []
  const looseItems: ImportedItem[] = []
  let current: ImportedGoal | null = null
  let itemCount = 0

  const lines = text.split(/\r?\n/)
  lines.forEach((rawLine, index) => {
    const lineNo = index + 1
    const line = rawLine.replace(/^\s*[-•*]\s+/, '').trim()
    if (line === '' || line.startsWith('#')) return

    if (/^без цели:?$/i.test(line)) {
      current = null
      return
    }

    const colon = line.indexOf(':')
    if (colon === -1) {
      errors.push(`Строка ${lineNo}: не понял «${line}». Нужно «Цель: …», «Неделя: …» или «Сегодня: …»`)
      return
    }

    const label = line.slice(0, colon).trim().toLowerCase().replace(/ё/g, 'е')
    const value = line.slice(colon + 1).trim()
    const key = KEYS.find(([pattern]) => pattern.test(label))?.[1]

    if (key === undefined) {
      errors.push(`Строка ${lineNo}: неизвестное слово «${line.slice(0, colon).trim()}»`)
      return
    }
    if (value === '') {
      errors.push(`Строка ${lineNo}: после двоеточия пусто`)
      return
    }

    if (key === 'goal') {
      if (value.length > IMPORT_LIMITS.goalTitle) {
        errors.push(`Строка ${lineNo}: цель длиннее ${IMPORT_LIMITS.goalTitle} символов`)
        return
      }
      current = { title: value, why: null, targetDate: null, metricName: null, items: [] }
      goals.push(current)
      return
    }

    if (key === 'why' || key === 'deadline' || key === 'metric') {
      const goal = current as ImportedGoal | null
      if (goal === null) {
        errors.push(`Строка ${lineNo}: «${line.slice(0, colon).trim()}» должно идти после строки «Цель: …»`)
        return
      }
      if (key === 'why') {
        if (value.length > IMPORT_LIMITS.why) {
          errors.push(`Строка ${lineNo}: «Зачем» длиннее ${IMPORT_LIMITS.why} символов`)
          return
        }
        goal.why = value
      } else if (key === 'deadline') {
        const date = parseDeadline(value)
        if (date === null) {
          errors.push(`Строка ${lineNo}: срок пиши как 30.06.2027`)
          return
        }
        goal.targetDate = date
      } else {
        goal.metricName = value
      }
      return
    }

    if (value.length > IMPORT_LIMITS.itemTitle) {
      errors.push(`Строка ${lineNo}: пункт длиннее ${IMPORT_LIMITS.itemTitle} символов`)
      return
    }
    itemCount += 1
    const item = itemFor(key as ItemKey, value, today)
    const goal = current as ImportedGoal | null
    if (goal === null) looseItems.push(item)
    else goal.items.push(item)
  })

  if (goals.length > IMPORT_LIMITS.goals) {
    errors.push(`Целей не больше ${IMPORT_LIMITS.goals} за раз`)
  }
  if (itemCount > IMPORT_LIMITS.items) {
    errors.push(`Пунктов не больше ${IMPORT_LIMITS.items} за раз`)
  }
  if (errors.length === 0 && goals.length === 0 && itemCount === 0) {
    errors.push('Текст пустой: нет ни одной цели или пункта')
  }

  return errors.length > 0 ? { ok: false, errors } : { ok: true, goals, looseItems }
}

/** Ключ для поиска дублей: регистр и лишние пробелы не важны. */
export function sameTitleKey(title: string): string {
  return title.trim().replace(/\s+/g, ' ').toLowerCase().replace(/ё/g, 'е')
}
