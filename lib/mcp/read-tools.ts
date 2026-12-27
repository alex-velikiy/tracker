import { z } from 'zod'

import { addDaysToDate, isBefore, startOfIsoWeek } from '@/lib/dates/day'
import { listAssistantCalls } from '@/lib/db/assistant-log'
import { listBooks } from '@/lib/db/books'
import { listDiary } from '@/lib/db/diary'
import { getActiveSeason, listEntriesFrom } from '@/lib/db/entries'
import { listFinanceAccounts, listFinanceBalances, listFinanceHoldings } from '@/lib/db/finance'
import { listMetrics, listMetricValuesFrom } from '@/lib/db/metrics'
import { listGoals, listPlanItemsFrom } from '@/lib/db/plan'
import { listWeeklyReviews } from '@/lib/db/review'
import { getUserSettings, listSpheres } from '@/lib/db/spheres'
import { listTasks } from '@/lib/db/tasks'
import { listWorkoutProgram, listWorkoutSetsFrom } from '@/lib/db/training'
import { monthlyNetWorth } from '@/lib/finance/history'
import { fetchLiveRates } from '@/lib/finance/rates'
import { accountsOf, isSaved, sectionOf, summarizeFinance, type FinanceSection } from '@/lib/finance/summary'
import {
  eventReport,
  habitReport,
  MAX_PERIOD_DAYS,
  metricReport,
  periodOf,
  planReport,
  previousPeriod,
  xpReport,
} from '@/lib/mcp/history'
import { defineTool, ToolError } from '@/lib/mcp/protocol'
import { dateField, READ, userToday } from '@/lib/mcp/shared'
import { searchDiary } from '@/lib/diary/view'
import { goalProgress } from '@/lib/plan/goal-progress'
import { seasonBounds } from '@/lib/scoring/season'
import { sphereProgress, xpBySphere } from '@/lib/scoring/xp'
import { formatProgram } from '@/lib/training/program'
import { lastResult, setCells, workoutFor, workoutProgress } from '@/lib/training/today'
import { diaryAuthorSchema, type DiaryAuthor, type DiaryEntry } from '@/lib/types/domain'
import { SPHERE_PALETTE } from '@/lib/ui/sphere-colors'
import { ACCOUNT_KIND_LABELS } from '@/lib/validation/finance'

/** Чтение: прошлое для разбора, вся настройка, тренировка, деньги, правки из чата. */

// --- История ------------------------------------------------------------------------

export const getHistory = defineTool({
  name: 'get_history',
  title: 'История и разбор периода',
  description:
    'Что было за период и как это рядом с таким же прошлым периодом: привычки (доля, серии, пропуски, дни недели), каждый день, разовые события, XP, показатели, план, тренировки, разборы недель, книги, записи дневника. По умолчанию последние 7 дней, дальше 31 дня дни сводятся в недели. Вызывай, когда человек спрашивает, что получилось, что нет, как прошла неделя или месяц. Доля считается от дней, когда привычку ждали: отдых и сегодняшний незаконченный день в пропуски не идут.',
  schema: z.object({
    from: dateField.optional().describe('Первый день, ГГГГ-ММ-ДД'),
    to: dateField.optional().describe('Последний день, по умолчанию сегодня'),
  }),
  annotations: READ,
  run: async ({ from, to }) => {
    const [settings, today] = await Promise.all([getUserSettings(), userToday()])
    const period = periodOf({ from, to, today })
    if (period.days < 1) throw new ToolError('Начало периода позже конца.')
    if (period.days > MAX_PERIOD_DAYS) throw new ToolError(`Не больше ${MAX_PERIOD_DAYS} дней за раз.`)

    const season = await getActiveSeason()
    const before = previousPeriod(period).from
    // серии считаются от начала сезона, а не только внутри периода
    const start = season && isBefore(season.startDate, before) ? season.startDate : before
    const [spheres, tasks, entries, metrics, values, plan, program, sets, reviews, books, diary] = await Promise.all([
      listSpheres(),
      listTasks(),
      listEntriesFrom(start),
      listMetrics(),
      listMetricValuesFrom(before),
      listPlanItemsFrom(startOfIsoWeek(period.from)),
      listWorkoutProgram(),
      listWorkoutSetsFrom(period.from),
      listWeeklyReviews(60),
      listBooks(),
      listDiary({ from: period.from, to: period.to }),
    ])
    const sphereNames = new Map(spheres.map((sphere) => [sphere.id, sphere.name]))
    const yesterday = addDaysToDate(today, -1)
    const closed = settings?.lastProcessedDate ?? null

    const exercises = new Map(program.exercises.map((exercise) => [exercise.id, exercise.name]))
    const workouts = new Map<string, { done: number; exercises: Set<string> }>()
    for (const set of sets) {
      if (!set.done || set.date > period.to) continue
      const day = workouts.get(set.date) ?? { done: 0, exercises: new Set<string>() }
      day.done += 1
      day.exercises.add(exercises.get(set.exerciseId) ?? 'упражнение')
      workouts.set(set.date, day)
    }

    return {
      period: { from: period.from, to: period.to, days: period.days, comparedWith: previousPeriod(period) },
      note:
        closed !== null && isBefore(closed, yesterday) && period.to > closed
          ? `Дни после ${closed} ещё не закрыты, они закроются, когда человек откроет сайт. До этого разрешённый отдых там выглядит пропуском, а штрафы не посчитаны.`
          : undefined,
      habits: habitReport({ entries, tasks, sphereNames, period, today, closedThrough: closed }),
      events: eventReport({ entries, tasks, period }),
      xp: xpReport({ entries, sphereNames, period }),
      metrics: metricReport({ metrics: metrics.filter((metric) => metric.archivedAt === null), values, period }),
      plan: planReport({ items: plan, period }),
      workouts: [...workouts].map(([date, day]) => ({ date, setsDone: day.done, exercises: [...day.exercises] })),
      reviews: reviews
        .filter((review) => review.weekStart <= period.to && addDaysToDate(review.weekStart, 6) >= period.from)
        .map(({ weekStart, wentWell, gotInWay, focus }) => ({ weekStart, wentWell, gotInWay, focus })),
      booksFinished: books
        .filter((book) => book.finishedOn !== null && book.finishedOn >= period.from && book.finishedOn <= period.to)
        .map((book) => book.title),
      diary: diaryForHistory(diary, period.days),
    }
  },
})

/** Месяц отдаём текстом, дольше — только число записей: их читает read_diary. */
function diaryForHistory(entries: readonly DiaryEntry[], days: number) {
  const live = entries.filter((entry) => entry.archivedAt === null)
  return days > 31 ? { count: live.length, readWith: 'read_diary' } : live.map(diaryRow)
}

// --- Дневник -------------------------------------------------------------------------

const AUTHOR_TEXT: Record<DiaryAuthor, string> = { me: 'слова человека', claude: 'наблюдение Claude' }

function diaryRow(entry: DiaryEntry) {
  return { id: entry.id, date: entry.date, who: AUTHOR_TEXT[entry.author], text: entry.body }
}

export const readDiary = defineTool({
  name: 'read_diary',
  title: 'Прочитать дневник',
  description:
    'Записи дневника, новые сверху: слова человека и наблюдения Claude, помечены отдельно. query ищет записи, где есть все слова запроса (ищи по началу слова, без окончания). Без дат — весь дневник. Вызывай, когда спрашивают, что происходило раньше, и перед разбором долгого периода.',
  schema: z.object({
    from: dateField.optional(),
    to: dateField.optional(),
    query: z.string().max(100).optional(),
    author: diaryAuthorSchema.optional().describe('me — слова человека, claude — наблюдения'),
    limit: z.number().int().min(1).max(200).default(60),
  }),
  annotations: READ,
  run: async ({ from, to, query, author, limit }) => {
    const live = (await listDiary({ from, to })).filter((entry) => entry.archivedAt === null)
    const found = searchDiary(live, { query, author })
    return { found: found.length, shown: Math.min(found.length, limit), entries: found.slice(0, limit).map(diaryRow) }
  },
})

// --- Настройка -------------------------------------------------------------------------

const colorTitle = new Map(SPHERE_PALETTE.map((entry) => [entry.light, entry.title]))

export const getSetup = defineTool({
  name: 'get_setup',
  title: 'Как настроен трекер',
  description:
    'Вся настройка с id: сферы с уровнем и XP, привычки и события с наградами и штрафами, показатели с целями, цели, книги, программа тренировок, сезон, а также архив. Вызывай перед любыми save_… и когда спрашивают про уровни, веса, цели или книги.',
  schema: z.object({}),
  annotations: READ,
  run: async () => {
    const today = await userToday()
    const season = await getActiveSeason()
    const [spheres, tasks, entries, metrics, values, goals, books, program] = await Promise.all([
      listSpheres(),
      listTasks(),
      season ? listEntriesFrom(season.startDate) : [],
      listMetrics(),
      listMetricValuesFrom(addDaysToDate(today, -400)),
      listGoals(),
      listBooks(),
      listWorkoutProgram(),
    ])
    const raw = xpBySphere(entries.filter((entry) => entry.seasonId === season?.id))
    const metricById = new Map(metrics.map((metric) => [metric.id, metric]))
    const activeDays = program.days.filter((day) => day.archivedAt === null)
    const bounds = season ? seasonBounds({ startDate: season.startDate, lengthDays: season.lengthDays, today }) : null
    const live = <T extends { archivedAt: string | null }>(rows: readonly T[]) => rows.filter((row) => row.archivedAt === null)
    const old = <T extends { archivedAt: string | null }>(rows: readonly T[]) => rows.filter((row) => row.archivedAt !== null)

    return {
      today,
      season:
        season && bounds
          ? {
              id: season.id,
              name: season.name,
              start: season.startDate,
              end: bounds.endDate,
              lengthDays: season.lengthDays,
              day: bounds.dayNumber,
              daysLeft: bounds.daysLeft,
            }
          : null,
      spheres: live(spheres).map((sphere) => {
        const progress = sphereProgress({ ...sphere, rawXp: raw.get(sphere.id) ?? 0 })
        return {
          id: sphere.id,
          name: sphere.name,
          color: colorTitle.get(sphere.color) ?? sphere.color,
          level: progress.level,
          xp: progress.displayXp,
          xpPerLevel: sphere.xpPerLevel,
          levelGrowthPercent: sphere.levelGrowthPercent,
          hpFloor: sphere.hpFloor,
        }
      }),
      habits: live(tasks)
        .filter((task) => task.kind === 'daily')
        .map((task) => ({
          id: task.id,
          title: task.title,
          sphereId: task.sphereId,
          when: task.notes,
          xpFull: task.xpFull,
          xpMin: task.xpMin,
          xpMiss: task.xpMiss,
          restDaysPerWeek: task.restDaysPerWeek,
          since: task.createdDate,
        })),
      events: live(tasks)
        .filter((task) => task.kind === 'adhoc')
        .map((task) => ({
          id: task.id,
          title: task.title,
          sphereId: task.sphereId,
          when: task.notes,
          xpValue: task.xpValue,
          dailyCap: task.dailyCap,
        })),
      metrics: live(metrics).map((metric) => ({
        id: metric.id,
        name: metric.name,
        unit: metric.unit,
        color: colorTitle.get(metric.color) ?? metric.color,
        startValue: metric.startValue,
        startDate: metric.startDate,
        targetValue: metric.targetValue,
        targetDate: metric.targetDate,
        higherIsBetter: metric.higherIsBetter,
        quickEntry: metric.quickEntry,
        filledBy: metric.source ?? undefined,
      })),
      goals: live(goals).map((goal) => ({
        id: goal.id,
        title: goal.title,
        why: goal.why,
        metricId: goal.metricId,
        targetDate: goal.targetDate,
        doneOn: goal.doneOn,
        progress: goalProgress({
          goal,
          metric: goal.metricId ? (metricById.get(goal.metricId) ?? null) : null,
          values: values.filter((value) => value.metricId === goal.metricId),
          today,
        }).progress,
      })),
      books: books.map(({ id, title, author, status, currentPage, totalPages, startedOn, finishedOn }) => ({
        id, title, author, status, currentPage, totalPages, startedOn, finishedOn,
      })),
      workoutProgram: formatProgram(activeDays, live(program.exercises)) || null,
      archive: {
        spheres: old(spheres).map((sphere) => ({ id: sphere.id, name: sphere.name })),
        habitsAndEvents: old(tasks).map((task) => ({ id: task.id, title: task.title })),
        metrics: old(metrics).map((metric) => ({ id: metric.id, name: metric.name })),
      },
    }
  },
})

// --- Тренировка -------------------------------------------------------------------------

export const getWorkout = defineTool({
  name: 'get_workout',
  title: 'Тренировка дня',
  description:
    'Тренировка по программе на день: упражнения с id, подходы и прошлый результат. Нужна перед save_workout_sets.',
  schema: z.object({ date: dateField.optional().describe('По умолчанию сегодня') }),
  annotations: READ,
  run: async ({ date }) => {
    const day = date ?? (await userToday())
    const [program, sets] = await Promise.all([listWorkoutProgram(), listWorkoutSetsFrom(addDaysToDate(day, -120))])
    const workout = workoutFor(day, program.days, program.exercises)
    if (!workout) return { date: day, workout: null, note: 'По программе в этот день отдых.' }
    return {
      date: day,
      workout: workout.day.title,
      progress: workoutProgress(workout, sets, day),
      exercises: workout.exercises.map((exercise) => {
        const last = lastResult(exercise, program.exercises, sets, day)
        return {
          id: exercise.id,
          name: exercise.name,
          target: exercise.target,
          note: exercise.note,
          sets: setCells(exercise, sets, day),
          last: last ? { date: last.date, values: last.values, weights: last.weights } : null,
        }
      }),
    }
  },
})

// --- Деньги ---------------------------------------------------------------------------------

export async function loadFinance() {
  const [accounts, holdings, balances] = await Promise.all([
    listFinanceAccounts(),
    listFinanceHoldings(),
    listFinanceBalances(),
  ])
  return { accounts, holdings, balances }
}

const HISTORY_MONTHS = 12

export const getFinances = defineTool({
  name: 'get_finances',
  title: 'Финансы',
  description:
    'Где лежат деньги и крипта, последние суммы (id строки — для set_balances и save_finance_rows, placeId — для save_finance_places), итоги в тенге и долларах и история по месяцам. Деньги и крипта считаются отдельно, не складывай их без просьбы. «Я должен» — долг: сумма положительная, растёт вместе с долгом. Вызывай, только когда речь о деньгах.',
  schema: z.object({}),
  annotations: READ,
  run: async () => {
    const [today, { accounts, holdings, balances }] = await Promise.all([userToday(), loadFinance()])
    const open = accounts.filter((account) => account.archivedAt === null)
    const openIds = new Set(open.map((account) => account.id))
    const rows = holdings.filter((holding) => holding.archivedAt === null && openIds.has(holding.accountId))
    const live = await fetchLiveRates(['KZT', ...rows.map((holding) => holding.asset)])

    const section = (name: FinanceSection) => {
      const own = accountsOf(accounts, name)
      const summary = summarizeFinance({ accounts: own, holdings, balances, live })
      const rate = summary.kztPerUsd
      const money = (usd: number) => ({ usd: Math.round(usd), kzt: rate === null ? null : Math.round(usd * rate) })
      return {
        summary,
        totals: {
          free: money(summary.freeUsd),
          saved: money(summary.inWorkUsd),
          all: money(summary.ownUsd),
          interestPerMonth: money(summary.monthlyInterestUsd),
          ...(name === 'money' ? { owedToMe: money(summary.lentUsd), iOwe: money(summary.debtUsd) } : {}),
          withoutPrice: summary.unpriced.length > 0 ? summary.unpriced : undefined,
        },
        byMonth: monthlyNetWorth({ accounts: own, holdings, balances, today, months: HISTORY_MONTHS })
          .filter((point) => point.usd !== null)
          .map((point) => ({
            month: point.month,
            usd: point.usd === null ? null : Math.round(point.usd),
            kzt: point.kzt === null ? null : Math.round(point.kzt),
            partial: point.partial ? true : undefined,
          })),
      }
    }
    const money = section('money')
    const crypto = section('crypto')
    const views = [...money.summary.accounts, ...crypto.summary.accounts]

    return {
      today,
      kztPerUsd: money.summary.kztPerUsd,
      money: { totals: money.totals, byMonth: money.byMonth },
      crypto: { totals: crypto.totals, byMonth: crypto.byMonth },
      balances: views.flatMap((view) =>
        view.holdings.map(({ holding, account, amount, date, usd }) => ({
          id: holding.id,
          placeId: account.id,
          place: account.name,
          kind: ACCOUNT_KIND_LABELS[account.kind],
          section: sectionOf(account.kind) === 'crypto' ? 'крипта' : 'деньги',
          asset: holding.asset,
          label: holding.label ?? undefined,
          saved: isSaved(holding, account),
          yearPercent: holding.apr ?? undefined,
          amount,
          usd: usd === null ? undefined : Math.round(usd * 100) / 100,
          updated: date,
        })),
      ),
      emptyPlaces: views
        .filter((view) => view.holdings.length === 0)
        .map((view) => ({ placeId: view.account.id, place: view.account.name, kind: ACCOUNT_KIND_LABELS[view.account.kind] })),
      archivedPlaces: accounts
        .filter((account) => account.archivedAt !== null)
        .map((account) => ({ placeId: account.id, place: account.name })),
    }
  },
})

// --- Что менял Claude --------------------------------------------------------------------------

const STATE_TEXT = { undoable: 'можно вернуть', undone: 'уже вернули', fixed: 'вернуть нельзя' } as const

export const getRecentChanges = defineTool({
  name: 'get_recent_changes',
  title: 'Последние записи из чата',
  description: 'Что недавно записано и изменено из чата, новые сверху. callId нужен для undo_change.',
  schema: z.object({}),
  annotations: READ,
  run: async () => ({
    changes: (await listAssistantCalls()).map((call) => ({
      callId: call.callId,
      at: call.createdAt,
      what: call.lines,
      state: STATE_TEXT[call.state],
    })),
  }),
})
