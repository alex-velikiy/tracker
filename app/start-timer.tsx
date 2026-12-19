'use client'

import { useEffect, useRef, useState } from 'react'

import { markPlanItemDone } from '@/app/plan/actions'

/**
 * Кнопка «Старт» у главной задачи дня. Вместо ожидания «щелчка» — лёгкий
 * старт: 2 минуты, чтобы просто начать, или час работы.
 *
 * - Час (и «ещё 25 минут») по окончании сам отмечает задачу сделанной.
 * - 2 минуты по окончании засчитывают старт и предлагают продолжить или
 *   отметить задачу.
 *
 * Таймер живёт в localStorage: можно закрыть приложение и вернуться.
 */

const STORAGE_KEY = 'tracker-start-timer'
const LONG_SESSION_MINUTES = 25

type Saved = { itemId: string; endsAt: number; minutes: number }

function readSaved(itemId: string): Saved | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const saved = JSON.parse(raw) as Saved
    return saved.itemId === itemId && typeof saved.endsAt === 'number' ? saved : null
  } catch {
    return null
  }
}

function clearSaved() {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // приватный режим Safari — без сохранения тоже работает
  }
}

function formatLeft(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

const buttonClass =
  'rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800'

const primaryClass =
  'rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400'

export function StartTimer({ itemId }: { itemId: string }) {
  const [timer, setTimer] = useState<Saved | null>(null)
  const [now, setNow] = useState(0)
  const [startDone, setStartDone] = useState(false)
  const doneFormRef = useRef<HTMLFormElement>(null)
  const submittedRef = useRef(false)

  // Таймер из прошлого захода — после загрузки, localStorage есть только в браузере.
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

  useEffect(() => {
    if (!finished || timer === null) return
    clearSaved()

    if (timer.minutes >= LONG_SESSION_MINUTES) {
      if (!submittedRef.current) {
        submittedRef.current = true
        doneFormRef.current?.requestSubmit()
      }
      return
    }

    const frame = window.requestAnimationFrame(() => {
      setTimer(null)
      setStartDone(true)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [finished, timer])

  function start(minutes: number) {
    const saved: Saved = { itemId, minutes, endsAt: Date.now() + minutes * 60_000 }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
    } catch {
      // без сохранения таймер всё равно идёт, пока страница открыта
    }
    submittedRef.current = false
    setStartDone(false)
    setNow(Date.now())
    setTimer(saved)
  }

  function stop() {
    clearSaved()
    setTimer(null)
  }

  const doneForm = (
    <form ref={doneFormRef} action={markPlanItemDone} className="contents">
      <input type="hidden" name="id" value={itemId} />
    </form>
  )

  if (timer !== null && !finished) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        {doneForm}
        <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
          {formatLeft(timer.endsAt - now)}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {timer.minutes >= LONG_SESSION_MINUTES
            ? 'по окончании задача отметится сама'
            : 'просто начни, остальное потом'}
        </p>
        <button type="button" onClick={stop} className={buttonClass}>
          Стоп
        </button>
      </div>
    )
  }

  if (timer !== null && finished) {
    return (
      <div>
        {doneForm}
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
          Время вышло — задача отмечена.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {doneForm}
      {startDone ? (
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
          2 минуты есть — старт засчитан. Продолжишь?
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {startDone ? (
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
          onClick={() => doneFormRef.current?.requestSubmit()}
          className={buttonClass}
        >
          Сделал ✓
        </button>
      </div>
    </div>
  )
}
