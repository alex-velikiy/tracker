import type { WorkoutDay, WorkoutExercise } from '@/lib/types/domain'

/**
 * Программа тренировок как текст. Человек пишет её так, как написал бы в
 * заметках, а сайт разбирает:
 *
 *   Пн — Верх тела
 *   Подтягивания: 4 × 5–8 | медленно вниз
 *   Отжимания: 3 × 10–15
 *
 *   Ср — Ноги
 *   Приседания: 4 × 15–20
 *   Прогулка: 30 мин
 *
 * Строка дня начинается с дня недели. Строка упражнения — «Название: подходы ×
 * цель | заметка»; если подходов нет («Прогулка: 30 мин»), подход один. Пустые
 * строки и строки с # пропускаются. Разбор и обратная сборка в текст — чистые
 * функции, их проверяют тесты.
 */

export const LIMITS = {
  title: 80,
  name: 80,
  target: 40,
  note: 200,
  sets: 10,
  exercisesPerDay: 15,
} as const

export type ParsedExercise = {
  name: string
  sets: number
  target: string | null
  note: string | null
}

export type ParsedDay = {
  weekday: number
  title: string
  exercises: ParsedExercise[]
}

export type ParseResult =
  | { ok: true; days: ParsedDay[] }
  | { ok: false; errors: string[] }

export const WEEKDAY_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const
export const WEEKDAY_LONG = [
  'понедельник',
  'вторник',
  'среда',
  'четверг',
  'пятница',
  'суббота',
  'воскресенье',
] as const

const WEEKDAY_TOKENS: ReadonlyArray<readonly [string, number]> = [
  ...WEEKDAY_LONG.map((name, index) => [name, index + 1] as const),
  ['среду', 3],
  ['пятницу', 5],
  ['субботу', 6],
  ...WEEKDAY_SHORT.map((name, index) => [name.toLowerCase(), index + 1] as const),
]

/** Разделители между днём недели и названием: «Пн — Верх», «Пн: Верх», «Пн. Верх». */
const SEPARATOR = /^[\s—–\-:.,]*/

function parseDayHeader(line: string): { weekday: number; title: string } | null {
  const lower = line.toLowerCase()
  for (const [token, weekday] of WEEKDAY_TOKENS) {
    if (!lower.startsWith(token)) continue
    const rest = line.slice(token.length)
    // «Пн» должно быть отдельным словом: «Пнёвка» — не понедельник
    if (rest !== '' && !/^[\s—–\-:.,]/.test(rest)) continue
    const title = rest.replace(SEPARATOR, '').trim()
    return { weekday, title: title === '' ? 'Тренировка' : title }
  }
  return null
}

/** Знак «×» пишут по-разному: ×, x, х (кириллица), *. */
const SETS_PATTERN = /^(\d{1,2})\s*[×xXхХ*]\s*(.*)$/
const INLINE_SETS_PATTERN = /^(.*\S)\s+(\d{1,2})\s*[×xXхХ*]\s*(.*)$/

function parseExercise(line: string): ParsedExercise | string {
  const withoutBullet = line.replace(/^(?:[-•*·]|\d{1,2}[.)])\s+/, '')
  const [main, ...noteParts] = withoutBullet.split('|')
  const note = noteParts.join('|').trim()

  const colon = main.indexOf(':')
  let name = (colon === -1 ? main : main.slice(0, colon)).trim()
  let spec = colon === -1 ? '' : main.slice(colon + 1).trim()

  // Без двоеточия тоже понимаем: «Отжимания 3 × 10–15».
  if (colon === -1) {
    const inline = INLINE_SETS_PATTERN.exec(name)
    if (inline) {
      name = inline[1].trim()
      spec = `${inline[2]} × ${inline[3]}`.trim()
    }
  }

  if (name === '') return 'нет названия упражнения'
  if (name.length > LIMITS.name) return `название длиннее ${LIMITS.name} символов`

  let sets = 1
  let target = spec
  const match = SETS_PATTERN.exec(spec)
  if (match) {
    sets = Number(match[1])
    target = match[2].trim()
  }

  if (sets < 1 || sets > LIMITS.sets) return `подходов должно быть от 1 до ${LIMITS.sets}`
  if (target.length > LIMITS.target) return `цель длиннее ${LIMITS.target} символов`
  if (note.length > LIMITS.note) return `заметка длиннее ${LIMITS.note} символов`

  return {
    name,
    sets,
    target: target === '' ? null : target,
    note: note === '' ? null : note,
  }
}

export function parseProgram(text: string): ParseResult {
  const days: ParsedDay[] = []
  const errors: string[] = []

  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim()
    const lineNo = index + 1
    if (line === '' || line.startsWith('#')) return

    const header = parseDayHeader(line)
    if (header) {
      if (days.some((day) => day.weekday === header.weekday)) {
        errors.push(`Строка ${lineNo}: ${WEEKDAY_LONG[header.weekday - 1]} уже есть выше`)
        return
      }
      if (header.title.length > LIMITS.title) {
        errors.push(`Строка ${lineNo}: название дня длиннее ${LIMITS.title} символов`)
        return
      }
      days.push({ ...header, exercises: [] })
      return
    }

    const current = days.at(-1)
    if (!current) {
      errors.push(`Строка ${lineNo}: сначала день недели, например «Пн — Верх тела»`)
      return
    }

    const exercise = parseExercise(line)
    if (typeof exercise === 'string') {
      errors.push(`Строка ${lineNo}: ${exercise}`)
      return
    }
    if (current.exercises.length >= LIMITS.exercisesPerDay) {
      errors.push(`Строка ${lineNo}: в одном дне не больше ${LIMITS.exercisesPerDay} упражнений`)
      return
    }
    current.exercises.push(exercise)
  })

  if (errors.length > 0) return { ok: false, errors }
  return { ok: true, days: [...days].sort((a, b) => a.weekday - b.weekday) }
}

/** Обратно в текст — чтобы редактировать действующую программу. */
export function formatProgram(
  days: readonly WorkoutDay[],
  exercises: readonly WorkoutExercise[],
): string {
  return [...days]
    .sort((a, b) => a.weekday - b.weekday)
    .map((day) => {
      const lines = exercises
        .filter((exercise) => exercise.dayId === day.id)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((exercise) => {
          const target = exercise.target ?? ''
          const spec =
            exercise.sets > 1
              ? `${exercise.sets} × ${target}`.trim()
              : target
          const note = exercise.note ? ` | ${exercise.note}` : ''
          return `${exercise.name}${spec ? `: ${spec}` : ''}${note}`
        })
      return [`${WEEKDAY_SHORT[day.weekday - 1]} — ${day.title}`, ...lines].join('\n')
    })
    .join('\n\n')
}
