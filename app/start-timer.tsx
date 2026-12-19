'use client'

import { useActionState, useEffect, useRef, useState } from 'react'

import { markPlanItemDone } from '@/app/plan/actions'
import { idleFormState } from '@/lib/actions/state'

/**
 * Кнопка «Старт» у главной задачи дня. Вместо ожидания «щелчка» — лёгкий
 * старт: 2 минуты, чтобы просто начать, или час работы.
 *
 * - Час (и «ещё 25 минут») по окончании сам отмечает задачу сделанной.
 *   Таймер стирается только после ответа сервера «сохранено», при ошибке —
 *   кнопка «Повторить».
 * - 2 минуты по окончании засчитывают старт и предлагают продолжить или
 *   отметить задачу; саму задачу не отмечают.
 *
 * Таймер живёт в localStorage: можно закрыть приложение и вернуться. Давно
 * истёкшие таймеры не подхватываются — вчерашний час не должен отметить
 * сегодняшнюю задачу.
 */

const STORAGE_KEY = 'tracker-start-timer'
const LONG_SESSION_MINUTES = 25
/** Сколько после окончания ещё подхватывать долгий таймер (закрыл приложение и вернулся). */
const LONG_GRACE_MS = 6 * 60 * 60_000
/** Короткий — только если вернулся почти сразу. */
const SHORT_GRACE_MS = 10 * 60_000

type Saved = { itemId: string; endsAt: number; minutes: number }

function clearSaved() {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // приватный режим Safari — без сохранения тоже работает
  }
}

function readSaved(itemId: string): Saved | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const saved = JSON.parse(raw) as Saved
    if (typeof saved.endsAt !== 'number' || typeof saved.minutes !== 'number') {
      clearSaved()
      return null
    }
    const grace = saved.minutes >= LONG_SESSION_MINUTES ? LONG_GRACE_MS : SHORT_GRACE_MS
    // Чужая задача (главное сменилось) или давно истёкший таймер — забываем.
    if (saved.itemId !== itemId || Date.now() > saved.endsAt + grace) {
      clearSaved()
      return null
    }
    return saved
  } catch {
    return null
  }
}

function formatLeft(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

const buttonClass =
  'rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800'

const primaryClass =
  'rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400'

export function StartTimer({ itemId }: { itemId: string }) {
  const [timer, setTimer] = useState<Saved | null>(null)
  const [now, setNow] = useState(0)
  const [state, formAction, pending] = useActionState(markPlanItemDone, idleFormState)
  const doneFormRef = useRef<HTMLFormElement>(null)
  const submittedForRef = useRef<number | null>(null)

  // Таймер из прошлого захода — после загрузки: localStorage есть только в браузере.
  useEffect(() => {
    const saved = readSaved(itemId)
    if (saved === null) return
    const frame = window.requestAnimationFrame(() => {
      setTimer(saved)
      setNow(Date.now())
    })
    return () => window.cancelAnimationFrame(frame)
  }, [itemId])

  useEffect(() => {
    if (timer === null) return
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(tick)
  }, [timer])

  const finished = timer !== null && now >= timer.endsAt
  const isLong = timer !== null && timer.minutes >= LONG_SESSION_MINUTES
  const shortFinished = finished && !isLong
  const longFinished = finished && isLong

  // Пока таймер идёт, остаток виден и в заголовке вкладки.
  const running = timer !== null && !finished
  const left = running ? formatLeft(timer.endsAt - now) : null
  useEffect(() => {
    if (left === null) return
    document.title = `${left} · ${document.title.replace(/^\d+:\d\d · /, '')}`
    return () => {
      // Только убираем свой префикс: за это время Next мог поставить заголовок другой страницы.
      document.title = document.title.replace(/^\d+:\d\d · /, '')
    }
  }, [left])

  // Короткий таймер закончился — запись больше не нужна, экран покажет «старт засчитан».
  useEffect(() => {
    if (shortFinished) clearSaved()
  }, [shortFinished])

  // Долгий закончился — отмечаем задачу один раз на этот таймер.
  useEffect(() => {
    if (!longFinished || timer === null) return
    if (submittedForRef.current === timer.endsAt) return
    submittedForRef.current = timer.endsAt
    doneFormRef.current?.requestSubmit()
  }, [longFinished, timer])

  // Стираем таймер только когда сервер подтвердил отметку.
  useEffect(() => {
    if (longFinished && state.status === 'success') clearSaved()
  }, [longFinished, state.status])

  function start(minutes: number) {
    const saved: Saved = { itemId, minutes, endsAt: Date.now() + minutes * 60_000 }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
    } catch {
      // без сохранения таймер всё равно идёт, пока страница открыта
    }
    submittedForRef.current = null
    setNow(Date.now())
    setTimer(saved)
  }

  function stop() {
    clearSaved()
    setTimer(null)
  }

  const doneForm = (
    <form ref={doneFormRef} action={formAction} className="contents">
      <input type="hidden" name="id" value={itemId} />
    </form>
  )

  const errorLine =
    state.status === 'error' ? (
      <p role="alert" className="text-sm text-red-600 dark:text-red-400">
        Не получилось отметить: {state.message}
      </p>
    ) : null

  if (timer !== null && !finished) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        {doneForm}
        <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
          {formatLeft(timer.endsAt - now)}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {isLong ? 'по окончании задача отметится сама' : 'просто начни, остальное потом'}
        </p>
        <button type="button" onClick={stop} className={buttonClass}>
          Стоп
        </button>
      </div>
    )
  }

  if (longFinished) {
    return (
      <div className="space-y-2">
        {doneForm}
        {state.status === 'success' ? (
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
            Время вышло — задача отмечена.
          </p>
        ) : state.status === 'error' ? (
          <>
            {errorLine}
            <button
              type="button"
              disabled={pending}
              onClick={() => doneFormRef.current?.requestSubmit()}
              className={primaryClass}
            >
              Повторить
            </button>
          </>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-300">Время вышло — отмечаю задачу…</p>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {doneForm}
      {shortFinished ? (
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
          2 минуты есть — старт засчитан. Продолжишь?
        </p>
      ) : null}
      {errorLine}
      <div className="flex flex-wrap gap-2">
        {shortFinished ? (
          <button type="button" onClick={() => start(LONG_SESSION_MINUTES)} className={primaryClass}>
            Ещё 25 минут
          </button>
        ) : (
          <>
            <button type="button" onClick={() => start(2)} className={primaryClass}>
              Старт · 2 мин
            </button>
            <button type="button" onClick={() => start(60)} className={buttonClass}>
              Час работы
            </button>
          </>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={() => doneFormRef.current?.requestSubmit()}
          className={buttonClass}
        >
          Сделал ✓
        </button>
      </div>
    </div>
  )
}
