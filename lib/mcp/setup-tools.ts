import { z } from 'zod'

import { createDiaryEntry, setDiaryArchived, updateDiaryEntry } from '@/app/diary/actions'
import {
  createAccount,
  createHolding,
  setAccountArchived,
  setHoldingArchived,
  updateAccount,
  updateHolding,
} from '@/app/finance/actions'
import {
  archiveMetric,
  createBook,
  createMetric,
  restoreMetric,
  updateBook,
  updateBookPage,
  updateMetric,
} from '@/app/overview/actions'
import { archiveGoal, createGoal, toggleGoalDone, updateGoal } from '@/app/plan/actions'
import { saveReview } from '@/app/review/actions'
import { updateSeason } from '@/app/season/actions'
import { archiveSphere, createSphere, moveSphere, restoreSphere, updateSphere } from '@/app/spheres/actions'
import { saveProgram, saveSet } from '@/app/sport/actions'
import { archiveTask, createTask, restoreTask, updateTask } from '@/app/tasks/actions'
import { idleFormState } from '@/lib/actions/state'
import { addDaysToDate } from '@/lib/dates/day'
import { undoAssistantCall } from '@/lib/db/assistant-log'
import { listBooks } from '@/lib/db/books'
import { listDiary } from '@/lib/db/diary'
import { getActiveSeason } from '@/lib/db/entries'
import { listFinanceAccounts, listFinanceHoldings } from '@/lib/db/finance'
import { listMetrics } from '@/lib/db/metrics'
import { listGoals } from '@/lib/db/plan'
import { listWeeklyReviews } from '@/lib/db/review'
import { listSpheres } from '@/lib/db/spheres'
import { listTasks } from '@/lib/db/tasks'
import { listWorkoutProgram, listWorkoutSetsFrom } from '@/lib/db/training'
import { looksLikeCredential } from '@/lib/diary/guard'
import { describeChanges, keep } from '@/lib/mcp/diff'
import { defineTool, ToolError } from '@/lib/mcp/protocol'
import {
  APPEND,
  createdId,
  dateField,
  form,
  idField,
  log,
  REPLACE,
  saveEach,
  throwIfFailed,
  userToday,
} from '@/lib/mcp/shared'
import { reviewWeekStart } from '@/lib/review/summary'
import { workoutFor } from '@/lib/training/today'
import { bookStatusSchema, diaryAuthorSchema, financeAccountKindSchema } from '@/lib/types/domain'
import { SPHERE_PALETTE } from '@/lib/ui/sphere-colors'
import { ACCOUNT_KIND_LABELS } from '@/lib/validation/finance'
import { BOOK_STATUS_LABELS } from '@/lib/validation/books'
import { SET_EDIT_DAYS } from '@/lib/validation/training'
import { sphereDefaults } from '@/lib/validation/spheres'
import { taskDefaults } from '@/lib/validation/tasks'

/**
 * Настройка трекера из чата: всё, что на сайте меняют руками. Идёт через те же
 * Server Actions. С id — правка, где непереданные поля остаются как были, без
 * id — новое. Удаления нет: archived убирает в архив. Каждый вызов можно
 * вернуть через undo_change (миграция 21).
 */

const colors = SPHERE_PALETTE.map((entry) => entry.title) as [string, ...string[]]
const colorField = z.enum(colors).optional()
const hexOf = (title: string | undefined) => SPHERE_PALETTE.find((entry) => entry.title === title)?.light
const titleOf = (hex: string) => SPHERE_PALETTE.find((entry) => entry.light === hex)?.title ?? hex

const archivedField = z.boolean().optional().describe('true — убрать в архив, false — вернуть')
const NEW_OR_EDIT = 'С id — правка, поля без изменений не передавай; без id — новое.'

function required<T>(value: T | null | undefined, message: string): T {
  if (value === undefined || value === null) throw new ToolError(message)
  return value
}

function find<T extends { id: string }>(rows: readonly T[], id: string, what: string): T {
  return required(
    rows.find((row) => row.id === id),
    `${what}: такого id нет`,
  )
}

function assertNewName(names: readonly string[], name: string): void {
  const key = name.trim().toLowerCase()
  if (names.some((other) => other.trim().toLowerCase() === key)) {
    throw new ToolError(`«${name}» уже есть. Чтобы изменить, передай id`)
  }
}

const isArchived = (row: { archivedAt: string | null } | undefined) => row !== undefined && row.archivedAt !== null

/** Кнопки архива на сайте молчат об ошибке, поэтому состояние перечитываем. */
async function confirmArchived(
  load: () => Promise<readonly { id: string; archivedAt: string | null }[]>,
  id: string,
  archived: boolean,
  name: string,
): Promise<void> {
  if (isArchived((await load()).find((row) => row.id === id)) !== archived) {
    throw new ToolError(`«${name}»: не сохранилось, попробуй ещё раз`)
  }
}

// --- Привычки и события ----------------------------------------------------------------

const xp = z.number().int()

export const saveHabits = defineTool({
  name: 'save_habits',
  title: 'Настроить привычки и события',
  description: `Создаёт и меняет привычки (kind daily) и разовые события (kind adhoc). ${NEW_OR_EDIT} Только по прямой просьбе человека изменить настройку: рассказ о дне сюда не относится. Вид поменять нельзя: создай новое, старое в архив. Новые награды действуют с этого дня, прошлые XP не пересчитываются.`,
  schema: z.object({
    items: z
      .array(
        z.object({
          id: idField.optional(),
          kind: z.enum(['daily', 'adhoc']).optional().describe('Только для нового'),
          title: z.string().trim().min(1).max(120).optional(),
          sphereId: z.uuid().optional(),
          when: z.string().max(2000).nullable().optional().describe('Когда и как делаю'),
          xpFull: xp.optional().describe('daily: награда полностью'),
          xpMin: xp.nullable().optional().describe('daily: награда за минимум, null — без минимума'),
          xpMiss: xp.max(0).optional().describe('daily: штраф за пропуск, 0 или минус'),
          restDaysPerWeek: z.number().int().min(0).max(7).optional().describe('daily: дней отдыха в неделю'),
          xpValue: xp.optional().describe('adhoc: XP за событие, минус — штраф'),
          dailyCap: z.number().int().nullable().optional().describe('adhoc: сколько раз в день засчитывать'),
          archived: archivedField,
        }),
      )
      .min(1)
      .max(20),
  }),
  annotations: REPLACE,
  run: ({ items }) =>
    saveEach(items, async (item) => {
      const [tasks, spheres] = await Promise.all([listTasks(), listSpheres()])
      const sphereName = (id: string) => find(spheres, id, 'Сфера').name
      if (item.sphereId !== undefined && isArchived(find(spheres, item.sphereId, 'Сфера'))) {
        throw new ToolError('Эта сфера в архиве')
      }

      if (item.id === undefined) {
        const title = required(item.title, 'Нужно название')
        const kind = required(item.kind, `«${title}»: нужен kind, daily или adhoc`)
        const sphereId = required(item.sphereId, `«${title}»: нужна сфера, sphereId из get_setup`)
        assertNewName(tasks.filter((task) => task.archivedAt === null).map((task) => task.title), title)
        const values = {
          xpFull: item.xpFull ?? taskDefaults.daily.xpFull,
          xpMiss: item.xpMiss ?? taskDefaults.daily.xpMiss,
          restDaysPerWeek: item.restDaysPerWeek ?? taskDefaults.daily.restDaysPerWeek,
          xpValue: kind === 'adhoc' ? required(item.xpValue, `«${title}»: нужен xpValue, сколько XP за событие`) : null,
        }
        throwIfFailed(
          await createTask(
            idleFormState,
            form({ ...values, sphereId, title, kind, notes: item.when, xpMin: item.xpMin, dailyCap: item.dailyCap }),
          ),
          title,
        )
        const numbers =
          kind === 'daily'
            ? `+${values.xpFull} XP, минимум ${item.xpMin ?? 'нет'}, пропуск ${values.xpMiss}, отдых ${values.restDaysPerWeek} в неделю`
            : `${values.xpValue} XP`
        return {
          id: createdId(tasks, await listTasks()),
          line: `${kind === 'daily' ? 'Новая привычка' : 'Новое событие'} «${title}», ${sphereName(sphereId)}: ${numbers}`,
        }
      }

      const task = find(tasks, item.id, 'Привычка')
      if (item.kind !== undefined && item.kind !== task.kind) throw new ToolError(`«${task.title}»: вид поменять нельзя`)
      const next = {
        title: keep(item.title, task.title),
        sphereId: keep(item.sphereId, task.sphereId),
        notes: keep(item.when, task.notes),
        xpFull: keep(item.xpFull, task.xpFull),
        xpMin: keep(item.xpMin, task.xpMin),
        xpMiss: keep(item.xpMiss, task.xpMiss),
        restDaysPerWeek: keep(item.restDaysPerWeek, task.restDaysPerWeek),
        xpValue: keep(item.xpValue, task.xpValue),
        dailyCap: keep(item.dailyCap, task.dailyCap),
      }
      const changes = describeChanges([
        ['название', task.title, next.title],
        ['сфера', sphereName(task.sphereId), sphereName(next.sphereId)],
        ['когда', task.notes, next.notes],
        ...(task.kind === 'daily'
          ? ([
              ['XP', task.xpFull, next.xpFull],
              ['минимум', task.xpMin, next.xpMin],
              ['пропуск', task.xpMiss, next.xpMiss],
              ['отдых в неделю', task.restDaysPerWeek, next.restDaysPerWeek],
            ] as const)
          : ([
              ['XP', task.xpValue, next.xpValue],
              ['раз в день', task.dailyCap, next.dailyCap],
            ] as const)),
        ['в архиве', isArchived(task), item.archived ?? isArchived(task)],
      ])
      const edits = Object.keys(item).some((key) => !['id', 'archived', 'kind'].includes(key))
      if (edits) throwIfFailed(await updateTask(idleFormState, form({ ...next, id: task.id, kind: task.kind })), task.title)
      if (item.archived !== undefined && item.archived !== isArchived(task)) {
        await (item.archived ? archiveTask : restoreTask)(form({ id: task.id }))
        await confirmArchived(listTasks, task.id, item.archived, task.title)
      }
      return { id: task.id, line: `${task.kind === 'daily' ? 'Привычка' : 'Событие'} «${task.title}»: ${changes}` }
    }),
})

// --- Сферы ------------------------------------------------------------------------------

export const saveSpheres = defineTool({
  name: 'save_spheres',
  title: 'Настроить сферы',
  description: `Создаёт и меняет сферы жизни. ${NEW_OR_EDIT} Только по прямой просьбе. Вместе со сферой в архив уходят все её привычки и события, поэтому перед archived: true переспроси. xpPerLevel и levelGrowthPercent сразу меняют показанный уровень.`,
  schema: z.object({
    items: z
      .array(
        z.object({
          id: idField.optional(),
          name: z.string().trim().min(1).max(60).optional(),
          color: colorField,
          xpPerLevel: z.number().int().optional(),
          levelGrowthPercent: z.number().int().optional(),
          hpFloor: z.number().int().max(0).optional().describe('Ниже этого XP не опускается'),
          move: z.enum(['up', 'down']).optional().describe('Сдвинуть в списке на одно место'),
          archived: archivedField,
        }),
      )
      .min(1)
      .max(10),
  }),
  annotations: REPLACE,
  run: ({ items }) =>
    saveEach(items, async (item) => {
      const spheres = await listSpheres()
      if (item.id === undefined) {
        const name = required(item.name, 'Нужно название сферы')
        const active = spheres.filter((sphere) => sphere.archivedAt === null)
        assertNewName(active.map((sphere) => sphere.name), name)
        const free = SPHERE_PALETTE.find((entry) => !active.some((sphere) => sphere.color === entry.light))
        throwIfFailed(
          await createSphere(
            idleFormState,
            form({
              name,
              color: hexOf(item.color) ?? free?.light ?? sphereDefaults.color,
              xpPerLevel: item.xpPerLevel ?? sphereDefaults.xpPerLevel,
              levelGrowthPercent: item.levelGrowthPercent ?? sphereDefaults.levelGrowthPercent,
              hpFloor: item.hpFloor ?? sphereDefaults.hpFloor,
            }),
          ),
          name,
        )
        return { id: createdId(spheres, await listSpheres()), line: `Новая сфера «${name}»` }
      }

      const sphere = find(spheres, item.id, 'Сфера')
      const next = {
        name: keep(item.name, sphere.name),
        color: hexOf(item.color) ?? sphere.color,
        xpPerLevel: keep(item.xpPerLevel, sphere.xpPerLevel),
        levelGrowthPercent: keep(item.levelGrowthPercent, sphere.levelGrowthPercent),
        hpFloor: keep(item.hpFloor, sphere.hpFloor),
      }
      const changes = describeChanges([
        ['название', sphere.name, next.name],
        ['цвет', titleOf(sphere.color), titleOf(next.color)],
        ['XP на уровень', sphere.xpPerLevel, next.xpPerLevel],
        ['рост уровня, %', sphere.levelGrowthPercent, next.levelGrowthPercent],
        ['пол XP', sphere.hpFloor, next.hpFloor],
        ['в архиве', isArchived(sphere), item.archived ?? isArchived(sphere)],
      ])
      const edits = Object.keys(item).some((key) => !['id', 'archived', 'move'].includes(key))
      if (edits) throwIfFailed(await updateSphere(idleFormState, form({ ...next, id: sphere.id })), sphere.name)
      if (item.archived !== undefined && item.archived !== isArchived(sphere)) {
        await (item.archived ? archiveSphere : restoreSphere)(form({ id: sphere.id }))
        await confirmArchived(listSpheres, sphere.id, item.archived, sphere.name)
      }
      if (item.move) await moveSphere(form({ id: sphere.id, direction: item.move }))
      const moved = item.move ? `, сдвинута ${item.move === 'up' ? 'выше' : 'ниже'}` : ''
      return { id: sphere.id, line: `Сфера «${sphere.name}»: ${changes}${moved}` }
    }),
})

// --- Показатели ----------------------------------------------------------------------------

export const saveMetricSetup = defineTool({
  name: 'save_metric_setup',
  title: 'Настроить показатели',
  description: `Создаёт и меняет сами показатели: название, единицу, цель, срок. Замеры записывает save_metrics. ${NEW_OR_EDIT} targetValue с targetDate — идти к значению к сроку, без срока — дневная норма.`,
  schema: z.object({
    items: z
      .array(
        z.object({
          id: idField.optional(),
          name: z.string().trim().min(1).max(60).optional(),
          unit: z.string().max(12).optional(),
          color: colorField,
          startValue: z.number().nullable().optional(),
          startDate: dateField.nullable().optional(),
          targetValue: z.number().nullable().optional(),
          targetDate: dateField.nullable().optional(),
          higherIsBetter: z.boolean().optional(),
          quickEntry: z.boolean().optional().describe('Показывать в быстром вводе на сайте'),
          archived: archivedField,
        }),
      )
      .min(1)
      .max(20),
  }),
  annotations: REPLACE,
  run: ({ items }) =>
    saveEach(items, async (item) => {
      const metrics = await listMetrics()
      const metric = item.id === undefined ? null : find(metrics, item.id, 'Показатель')
      const name = required(item.name ?? metric?.name, 'Нужно название показателя')
      const next = {
        name,
        unit: keep(item.unit, metric?.unit ?? ''),
        color: hexOf(item.color) ?? metric?.color ?? SPHERE_PALETTE[metrics.length % SPHERE_PALETTE.length].light,
        startValue: keep(item.startValue, metric?.startValue ?? null),
        startDate: keep(item.startDate, metric?.startDate ?? null),
        targetValue: keep(item.targetValue, metric?.targetValue ?? null),
        targetDate: keep(item.targetDate, metric?.targetDate ?? null),
        higherIsBetter: keep(item.higherIsBetter, metric?.higherIsBetter ?? true),
        quickEntry: keep(item.quickEntry, metric?.quickEntry ?? true),
      }
      if (metric === null) {
        assertNewName(metrics.filter((row) => row.archivedAt === null).map((row) => row.name), name)
        throwIfFailed(await createMetric(idleFormState, form(next)), name)
        const target = next.targetValue === null ? '' : `, цель ${next.targetValue}${next.targetDate ? ` к ${next.targetDate}` : ''}`
        return { id: createdId(metrics, await listMetrics()), line: `Новый показатель «${name}»${target}` }
      }
      const changes = describeChanges([
        ['название', metric.name, next.name],
        ['единица', metric.unit, next.unit],
        ['цвет', titleOf(metric.color), titleOf(next.color)],
        ['старт', metric.startValue, next.startValue],
        ['дата старта', metric.startDate, next.startDate],
        ['цель', metric.targetValue, next.targetValue],
        ['срок', metric.targetDate, next.targetDate],
        ['больше — лучше', metric.higherIsBetter, next.higherIsBetter],
        ['быстрый ввод', metric.quickEntry, next.quickEntry],
        ['в архиве', isArchived(metric), item.archived ?? isArchived(metric)],
      ])
      const edits = Object.keys(item).some((key) => !['id', 'archived'].includes(key))
      if (edits) throwIfFailed(await updateMetric(idleFormState, form({ ...next, id: metric.id })), metric.name)
      if (item.archived !== undefined && item.archived !== isArchived(metric)) {
        await (item.archived ? archiveMetric : restoreMetric)(form({ id: metric.id }))
        await confirmArchived(listMetrics, metric.id, item.archived, metric.name)
      }
      return { id: metric.id, line: `Показатель «${metric.name}»: ${changes}` }
    }),
})

// --- Цели -----------------------------------------------------------------------------------

export const saveGoals = defineTool({
  name: 'save_goals',
  title: 'Цели',
  description: `Создаёт, меняет и закрывает цели. ${NEW_OR_EDIT} metricId привязывает цель к показателю, и прогресс берётся из его замеров.`,
  schema: z.object({
    items: z
      .array(
        z.object({
          id: idField.optional(),
          title: z.string().trim().min(1).max(120).optional(),
          why: z.string().max(500).nullable().optional(),
          metricId: z.uuid().nullable().optional(),
          targetDate: dateField.nullable().optional(),
          done: z.boolean().optional().describe('Достигнута или снова открыта'),
          archived: z.literal(true).optional().describe('Убрать в архив'),
        }),
      )
      .min(1)
      .max(20),
  }),
  annotations: REPLACE,
  run: ({ items }) =>
    saveEach(items, async (item) => {
      const [goals, metrics] = await Promise.all([listGoals(), listMetrics()])
      const metricName = (id: string | null) => (id === null ? null : find(metrics, id, 'Показатель').name)
      if (item.id === undefined) {
        const title = required(item.title, 'Нужно название цели')
        assertNewName(goals.filter((goal) => goal.archivedAt === null).map((goal) => goal.title), title)
        metricName(item.metricId ?? null)
        throwIfFailed(
          await createGoal(idleFormState, form({ title, why: item.why, metricId: item.metricId, targetDate: item.targetDate })),
          title,
        )
        return {
          id: createdId(goals, await listGoals()),
          line: `Новая цель «${title}»${item.targetDate ? ` к ${item.targetDate}` : ''}`,
        }
      }

      const goal = find(goals, item.id, 'Цель')
      if (goal.archivedAt !== null) throw new ToolError(`«${goal.title}» в архиве`)
      const next = {
        title: keep(item.title, goal.title),
        why: keep(item.why, goal.why),
        metricId: keep(item.metricId, goal.metricId),
        targetDate: keep(item.targetDate, goal.targetDate),
      }
      const wasDone = goal.doneOn !== null
      const changes = describeChanges([
        ['название', goal.title, next.title],
        ['зачем', goal.why, next.why],
        ['показатель', metricName(goal.metricId), metricName(next.metricId)],
        ['срок', goal.targetDate, next.targetDate],
        ['достигнута', wasDone, item.done ?? wasDone],
        ['в архиве', false, item.archived ?? false],
      ])
      const edits = Object.keys(item).some((key) => !['id', 'archived', 'done'].includes(key))
      if (edits) throwIfFailed(await updateGoal(idleFormState, form({ ...next, id: goal.id })), goal.title)
      if (item.done !== undefined && item.done !== wasDone) await toggleGoalDone(form({ id: goal.id }))
      if (item.archived) await archiveGoal(form({ id: goal.id }))
      const after = find(await listGoals(), goal.id, 'Цель')
      if ((after.doneOn !== null) !== (item.done ?? wasDone) || isArchived(after) !== (item.archived ?? false)) {
        throw new ToolError(`«${goal.title}»: не сохранилось, попробуй ещё раз`)
      }
      return { id: goal.id, line: `Цель «${goal.title}»: ${changes}` }
    }),
})

// --- Книги ------------------------------------------------------------------------------------

export const saveBooks = defineTool({
  name: 'save_books',
  title: 'Книги',
  description: `Добавляет книги, отмечает страницу и статус: planned — хочу прочитать, reading — читаю, done — прочитал, dropped — бросил. ${NEW_OR_EDIT} Последняя страница сама закрывает книгу.`,
  schema: z.object({
    items: z
      .array(
        z.object({
          id: idField.optional(),
          title: z.string().trim().min(1).max(200).optional(),
          author: z.string().max(120).nullable().optional(),
          totalPages: z.number().int().min(1).nullable().optional(),
          status: bookStatusSchema.optional(),
          page: z.number().int().min(0).optional().describe('На какой странице остановился'),
        }),
      )
      .min(1)
      .max(20),
  }),
  annotations: REPLACE,
  run: ({ items }) =>
    saveEach(items, async (item) => {
      const books = await listBooks()
      const current = item.id === undefined ? null : find(books, item.id, 'Книга')
      const title = required(item.title ?? current?.title, 'Нужно название книги')
      const next = {
        title,
        author: keep(item.author, current?.author ?? null),
        totalPages: keep(item.totalPages, current?.totalPages ?? null),
        status: item.status ?? current?.status ?? (item.page ? 'reading' : 'planned'),
      }
      let id = current?.id
      if (id === undefined) {
        assertNewName(books.map((book) => book.title), title)
        throwIfFailed(await createBook(idleFormState, form(next)), title)
        id = createdId(books, await listBooks())
      } else if (Object.keys(item).some((key) => !['id', 'page'].includes(key))) {
        throwIfFailed(await updateBook(idleFormState, form({ ...next, id })), title)
      }
      if (item.page !== undefined) throwIfFailed(await updateBookPage(idleFormState, form({ id, page: item.page })), title)
      const after = find(await listBooks(), id, 'Книга')
      if (current === null) {
        return { id, line: `Новая книга «${title}»: ${BOOK_STATUS_LABELS[after.status].toLowerCase()}, страница ${after.currentPage}` }
      }
      return {
        id,
        line: `Книга «${current.title}»: ${describeChanges([
          ['название', current.title, after.title],
          ['автор', current.author, after.author],
          ['страниц всего', current.totalPages, after.totalPages],
          ['статус', BOOK_STATUS_LABELS[current.status], BOOK_STATUS_LABELS[after.status]],
          ['страница', current.currentPage, after.currentPage],
        ])}`,
      }
    }),
})

// --- Места и строки в финансах --------------------------------------------------------------------

const kindsText = financeAccountKindSchema.options.map((kind) => `${kind} — ${ACCOUNT_KIND_LABELS[kind]}`).join(', ')

export const saveFinancePlaces = defineTool({
  name: 'save_finance_places',
  title: 'Места в финансах',
  description: `Создаёт и меняет места, где лежат деньги: ${kindsText}. ${NEW_OR_EDIT} Место в архиве пропадает из итогов, поэтому перед archived: true переспроси. Только названия: номера карт, адреса кошельков и пароли сюда нельзя. Суммы меняет set_balances.`,
  schema: z.object({
    items: z
      .array(
        z.object({
          id: idField.optional().describe('placeId из get_finances'),
          name: z.string().trim().min(1).max(40).optional(),
          kind: financeAccountKindSchema.optional(),
          archived: archivedField,
        }),
      )
      .min(1)
      .max(20),
  }),
  annotations: REPLACE,
  run: ({ items }) =>
    saveEach(items, async (item) => {
      const accounts = await listFinanceAccounts()
      if (item.id === undefined) {
        const name = required(item.name, 'Нужно название места')
        const kind = required(item.kind, `«${name}»: нужен вид места, kind`)
        assertNewName(accounts.filter((account) => account.archivedAt === null).map((account) => account.name), name)
        throwIfFailed(await createAccount(idleFormState, form({ name, kind })), name)
        return {
          id: createdId(accounts, await listFinanceAccounts()),
          line: `Финансы, новое место «${name}», ${ACCOUNT_KIND_LABELS[kind].toLowerCase()}`,
        }
      }
      const account = find(accounts, item.id, 'Место')
      const next = { name: keep(item.name, account.name), kind: keep(item.kind, account.kind) }
      const changes = describeChanges([
        ['название', account.name, next.name],
        ['вид', ACCOUNT_KIND_LABELS[account.kind], ACCOUNT_KIND_LABELS[next.kind]],
        ['в архиве', isArchived(account), item.archived ?? isArchived(account)],
      ])
      if (item.name !== undefined || item.kind !== undefined) {
        throwIfFailed(await updateAccount(idleFormState, form({ ...next, id: account.id })), account.name)
      }
      if (item.archived !== undefined && item.archived !== isArchived(account)) {
        await setAccountArchived(form({ id: account.id, archived: item.archived }))
        await confirmArchived(listFinanceAccounts, account.id, item.archived, account.name)
      }
      return { id: account.id, line: `Финансы, место «${account.name}»: ${changes}` }
    }),
})

export const saveFinanceRows = defineTool({
  name: 'save_finance_rows',
  title: 'Валюты и монеты в местах',
  description: `Добавляет в место валюту или монету (можно сразу с суммой) и меняет подпись, процент, «в сохранности». ${NEW_OR_EDIT} В банк, наличные и депозит — только обычные валюты, на биржу и в кошелёк — только монеты. Валюту у готовой строки не поменять: добавь новую строку. Сумму готовой строки меняет set_balances.`,
  schema: z.object({
    items: z
      .array(
        z.object({
          id: idField.optional().describe('id строки из get_finances'),
          placeId: z.uuid().optional().describe('Только для новой'),
          asset: z.string().max(10).optional().describe('KZT, USD, USDT, ETH; только для новой'),
          amount: z.number().min(0).max(1e15).optional().describe('Только для новой'),
          label: z.string().max(40).nullable().optional(),
          saved: z.boolean().optional().describe('Не для трат: депозит, Earn, стейкинг'),
          yearPercent: z.number().min(0).max(1000).nullable().optional(),
          manualPriceUsd: z.number().positive().nullable().optional().describe('Своя цена монеты в $, если курс не находится'),
          archived: archivedField,
        }),
      )
      .min(1)
      .max(20),
  }),
  annotations: REPLACE,
  run: ({ items }) =>
    saveEach(items, async (item) => {
      const [accounts, holdings] = await Promise.all([listFinanceAccounts(), listFinanceHoldings()])
      if (item.id === undefined) {
        const place = find(accounts, required(item.placeId, 'Нужен placeId'), 'Место')
        const asset = required(item.asset, `«${place.name}»: нужна валюта, asset`).trim().toUpperCase()
        if (isArchived(place)) throw new ToolError(`«${place.name}» в архиве`)
        const twin = holdings.some(
          (row) =>
            row.accountId === place.id &&
            row.archivedAt === null &&
            row.asset === asset &&
            (row.label ?? '') === (item.label ?? '').trim(),
        )
        if (twin) throw new ToolError(`«${place.name}», ${asset}: такая строка уже есть, меняй её по id`)
        const state = await createHolding(
          idleFormState,
          form({
            accountId: place.id,
            asset,
            label: item.label,
            inWork: item.saved ?? false,
            apr: item.yearPercent,
            manualPriceUsd: item.manualPriceUsd,
            amount: item.amount,
          }),
        )
        throwIfFailed(state, `${place.name}, ${asset}`)
        return {
          id: createdId(holdings, await listFinanceHoldings()),
          line: `Финансы, «${place.name}»: добавлено ${asset}${item.amount === undefined ? '' : `, сумма ${item.amount}`}`,
        }
      }

      const row = find(holdings, item.id, 'Строка')
      const place = find(accounts, row.accountId, 'Место')
      const name = [place.name, row.label ?? row.asset].join(', ')
      if (item.asset !== undefined && item.asset.trim().toUpperCase() !== row.asset) {
        throw new ToolError(`«${name}»: валюту не поменять, добавь новую строку`)
      }
      if (item.amount !== undefined) throw new ToolError(`«${name}»: сумму меняет set_balances`)
      const next = {
        label: keep(item.label, row.label),
        inWork: keep(item.saved, row.inWork),
        apr: keep(item.yearPercent, row.apr),
        manualPriceUsd: keep(item.manualPriceUsd, row.manualPriceUsd),
      }
      const changes = describeChanges([
        ['подпись', row.label, next.label],
        ['в сохранности', row.inWork, next.inWork],
        ['процент в год', row.apr, next.apr],
        ['своя цена, $', row.manualPriceUsd, next.manualPriceUsd],
        ['в архиве', isArchived(row), item.archived ?? isArchived(row)],
      ])
      const edits = Object.keys(item).some((key) => ['label', 'saved', 'yearPercent', 'manualPriceUsd'].includes(key))
      if (edits) throwIfFailed(await updateHolding(idleFormState, form({ ...next, id: row.id, asset: row.asset })), name)
      if (item.archived !== undefined && item.archived !== isArchived(row)) {
        await setHoldingArchived(form({ id: row.id, archived: item.archived }))
        await confirmArchived(listFinanceHoldings, row.id, item.archived, name)
      }
      return { id: row.id, line: `Финансы, «${name}»: ${changes}` }
    }),
})

// --- Дневник --------------------------------------------------------------------------------------------

const DIARY_AUTHOR = { me: 'твои слова', claude: 'наблюдение Claude' } as const
const excerpt = (text: string) => (text.length > 120 ? `${text.slice(0, 117)}…` : text)

export const saveDiary = defineTool({
  name: 'save_diary',
  title: 'Записать в дневник',
  description: `Записывает в дневник. author me — слова человека: близко к тому, как он сказал, без твоих добавлений и выводов. author claude — твоё наблюдение: факт или связь, которые видны в его словах и данных, одно-три предложения. Не смешивай их в одной записи. В наблюдениях никаких оценок характера, диагнозов и догадок о здоровье, деньгах и чужой личной жизни. ${NEW_OR_EDIT} Автора и чужой текст не переписывай: наблюдение исправляй, слова человека — только по его просьбе.`,
  schema: z.object({
    items: z
      .array(
        z.object({
          id: idField.optional(),
          author: diaryAuthorSchema.optional().describe('Только для новой'),
          date: dateField.optional().describe('О каком дне запись, по умолчанию сегодня'),
          text: z.string().trim().min(1).max(4000).optional(),
          archived: archivedField,
        }),
      )
      .min(1)
      .max(31),
  }),
  annotations: REPLACE,
  run: ({ items }) =>
    saveEach(
      items,
      async (item) => {
        const entries = await listDiary()
        if (item.id === undefined) {
          const text = required(item.text, 'Нужен текст записи')
          const author = required(item.author, 'Нужен author: me или claude')
          const date = item.date ?? (await userToday())
          const twin = entries.some(
            (row) => row.archivedAt === null && row.date === date && row.author === author && row.body === text,
          )
          if (twin) throw new ToolError(`За ${date} такая запись уже есть`)
          throwIfFailed(await createDiaryEntry(idleFormState, form({ date, author, body: text })), 'Дневник')
          return {
            id: createdId(entries, await listDiary()),
            line: `Дневник за ${date}, ${DIARY_AUTHOR[author]}: ${excerpt(text)}`,
          }
        }

        const entry = find(entries, item.id, 'Запись')
        if (item.author !== undefined && item.author !== entry.author) throw new ToolError('Автора записи поменять нельзя')
        const next = { date: keep(item.date, entry.date), body: keep(item.text, entry.body) }
        if (item.date !== undefined || item.text !== undefined) {
          throwIfFailed(await updateDiaryEntry(idleFormState, form({ ...next, id: entry.id })), 'Дневник')
        }
        if (item.archived !== undefined && item.archived !== isArchived(entry)) {
          await setDiaryArchived(form({ id: entry.id, archived: item.archived }))
          await confirmArchived(listDiary, entry.id, item.archived, 'Запись дневника')
        }
        return {
          id: entry.id,
          line: `Дневник за ${entry.date}, ${DIARY_AUTHOR[entry.author]}: ${describeChanges([
            ['дата', entry.date, next.date],
            ['текст', excerpt(entry.body), excerpt(next.body)],
            ['текст дальше начала', false, excerpt(entry.body) === excerpt(next.body) && entry.body !== next.body],
            ['убрана', isArchived(entry), item.archived ?? isArchived(entry)],
          ])}`,
        }
      },
      looksLikeCredential,
    ),
})

// --- Разбор недели, спорт, сезон ----------------------------------------------------------------------

export const saveWeekReview = defineTool({
  name: 'save_week_review',
  title: 'Разбор недели',
  description:
    'Записывает разбор недели словами человека: что получилось, что мешало, фокус, и шаги в план следующей недели. Разбирается текущая неделя, а в понедельник и вторник по умолчанию прошлая. Непереданные ответы остаются как были. Свои выводы как его слова не записывай.',
  schema: z.object({
    weekStart: dateField.optional().describe('Понедельник недели'),
    wentWell: z.string().max(1000).optional(),
    gotInWay: z.string().max(1000).optional(),
    focus: z.string().max(1000).optional(),
    nextWeekSteps: z.array(z.string().trim().min(1).max(200)).max(15).optional(),
  }),
  annotations: REPLACE,
  run: async ({ weekStart, wentWell, gotInWay, focus, nextWeekSteps }) => {
    const week = weekStart ?? reviewWeekStart(await userToday())
    const old = (await listWeeklyReviews(4)).find((review) => review.weekStart === week)
    const next = {
      wentWell: keep(wentWell, old?.wentWell ?? ''),
      gotInWay: keep(gotInWay, old?.gotInWay ?? ''),
      focus: keep(focus, old?.focus ?? ''),
    }
    return saveEach([{ ...next, steps: (nextWeekSteps ?? []).join('\n') }], async (item) => {
      throwIfFailed(await saveReview(idleFormState, form({ ...item, weekStart: week })), 'Разбор недели')
      const changes = describeChanges([
        ['получилось', old?.wentWell, next.wentWell],
        ['мешало', old?.gotInWay, next.gotInWay],
        ['фокус', old?.focus, next.focus],
      ])
      const steps = nextWeekSteps?.length ? `, шагов в план: ${nextWeekSteps.length}` : ''
      return { line: `Разбор недели с ${week}: ${changes}${steps}` }
    })
  },
})

export const saveWorkoutSets = defineTool({
  name: 'save_workout_sets',
  title: 'Записать подходы',
  description: `Записывает подходы тренировки: повторы или секунды (value), вес в кг (weight) и что сделано. exerciseId бери из get_workout. Можно за последние ${SET_EDIT_DAYS} дней. Саму привычку «Тренировка» это не отмечает, для неё mark_habits.`,
  schema: z.object({
    date: dateField.optional().describe('По умолчанию сегодня'),
    sets: z
      .array(
        z.object({
          exerciseId: z.uuid(),
          setNo: z.number().int().min(1).max(10),
          value: z.number().min(0).max(9999).nullable().optional(),
          weight: z.number().min(0).max(999).nullable().optional(),
          done: z.boolean().default(true),
        }),
      )
      .min(1)
      .max(60),
  }),
  annotations: REPLACE,
  run: async ({ date, sets }) => {
    const today = await userToday()
    const day = date ?? today
    if (day > today || day < addDaysToDate(today, -SET_EDIT_DAYS)) {
      throw new ToolError(`Подходы записываются за последние ${SET_EDIT_DAYS} дней.`)
    }
    const [program, existing] = await Promise.all([listWorkoutProgram(), listWorkoutSetsFrom(day)])
    const workout = workoutFor(day, program.days, program.exercises)
    if (!workout) throw new ToolError('По программе в этот день нет тренировки. Ничего не записано.')
    const byId = new Map(workout.exercises.map((exercise) => [exercise.id, exercise]))
    for (const set of sets) {
      const exercise = byId.get(set.exerciseId)
      if (!exercise) throw new ToolError('Ничего не записано: такого упражнения в этот день нет, возьми id из get_workout.')
      if (set.setNo > exercise.sets) throw new ToolError(`Ничего не записано: у «${exercise.name}» подходов ${exercise.sets}.`)
    }
    assertPairsUnique(sets.map((set) => `${set.exerciseId} ${set.setNo}`))

    const lines = new Map<string, string[]>()
    for (const set of sets) {
      const name = byId.get(set.exerciseId)?.name ?? ''
      const old = existing.find(
        (row) => row.exerciseId === set.exerciseId && row.date === day && row.setNo === set.setNo,
      )
      const value = keep(set.value, old?.value ?? null)
      const weight = keep(set.weight, old?.weight ?? null)
      throwIfFailed(
        await saveSet(
          idleFormState,
          form({ exerciseId: set.exerciseId, date: day, setNo: set.setNo, value, weight, done: set.done ? '1' : '0' }),
        ),
        `${name}, подход ${set.setNo}`,
      )
      const text = !set.done ? 'не сделан' : [value ?? 'сделан', weight === null ? null : `${weight} кг`].filter((part) => part !== null).join(' × ')
      lines.set(name, [...(lines.get(name) ?? []), `${set.setNo}: ${text}`])
    }
    const saved = [...lines].map(([name, parts]) => `${name}, подходы ${parts.join('; ')}`)
    await log(saved.map((line) => `Спорт за ${day}. ${line}`))
    return { date: day, saved }
  },
})

function assertPairsUnique(keys: readonly string[]): void {
  if (new Set(keys).size !== keys.length) throw new ToolError('Один подход указан дважды. Ничего не записано.')
}

export const saveWorkoutProgram = defineTool({
  name: 'save_workout_program',
  title: 'Заменить программу тренировок',
  description:
    'Заменяет программу целиком. Формат как в workoutProgram из get_setup: строка дня «Пн — Верх тела», под ней упражнения «Подтягивания: 4 × 8-10 | заметка». Чтобы поменять одно упражнение, возьми текущий текст, поправь и передай весь. Записанные подходы остаются.',
  schema: z.object({ program: z.string().min(1).max(6000) }),
  annotations: REPLACE,
  run: async ({ program }) => {
    throwIfFailed(await saveProgram(idleFormState, form({ program })), 'Программа')
    const days = (await listWorkoutProgram()).days.filter((day) => day.archivedAt === null)
    const line = `Программа тренировок заменена, дней: ${days.length}`
    await log([line])
    return { saved: line }
  },
})

export const updateSeasonTool = defineTool({
  name: 'update_season',
  title: 'Изменить сезон',
  description:
    'Меняет название и длину текущего сезона. Закончить сезон и начать новый можно только на сайте: это обнуляет счётчики.',
  schema: z.object({
    name: z.string().trim().min(1).max(60).optional(),
    lengthDays: z.number().int().min(1).max(366).optional(),
  }),
  annotations: REPLACE,
  run: async ({ name, lengthDays }) => {
    const season = required(await getActiveSeason(), 'Нет активного сезона')
    const next = { name: keep(name, season.name), lengthDays: keep(lengthDays, season.lengthDays) }
    return saveEach([next], async () => {
      throwIfFailed(await updateSeason(idleFormState, form({ ...next, id: season.id })), season.name)
      return {
        line: `Сезон «${season.name}»: ${describeChanges([
          ['название', season.name, next.name],
          ['длина, дней', season.lengthDays, next.lengthDays],
        ])}`,
      }
    })
  },
})

// --- Отмена --------------------------------------------------------------------------------------------

export const undoChange = defineTool({
  name: 'undo_change',
  title: 'Вернуть как было',
  description:
    'Отменяет целиком один прошлый вызов: всё, что он записал или изменил, становится как до него. callId бери из get_recent_changes. Если после этого то же самое меняли ещё раз, отмены не будет — поправь обычной командой.',
  schema: z.object({ callId: z.uuid() }),
  annotations: APPEND,
  run: async ({ callId }) => {
    const result = await undoAssistantCall(callId)
    if (!result.ok) throw new ToolError(result.message)
    const line = `Вернул как было, изменений: ${result.count}`
    await log([line])
    return { saved: line }
  },
})
