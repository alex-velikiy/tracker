'use client'

import { useActionState, useState } from 'react'

import { createHealthToken, type HealthTokenState } from '@/app/overview/metrics/health-actions'
import type { HealthStatus } from '@/lib/db/health'
import { HEALTH_METRICS } from '@/lib/health/catalog'

const buttonClass =
  'rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
const primaryClass =
  'rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-700 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white'
const codeClass =
  'block w-full break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs text-slate-800 dark:bg-slate-900 dark:text-slate-100'

function formatTime(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone: timezone,
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)

  return (
    <div className="space-y-1">
      <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
      <code className={codeClass}>{value}</code>
      <button
        type="button"
        className="text-xs text-slate-600 underline underline-offset-2 dark:text-slate-300"
        onClick={() => {
          void navigator.clipboard.writeText(value).then(() => setCopied(true))
        }}
      >
        {copied ? 'Скопировано' : 'Скопировать'}
      </button>
    </div>
  )
}

/**
 * Apple Health через команду на iPhone. Сайт не может читать Здоровье сам,
 * поэтому раз в день команда отправляет итоги дня на /api/health с личным
 * ключом. Пошаговая инструкция по созданию команды — в docs/apple-health.md.
 */
export function HealthPanel({
  status,
  origin,
  timezone,
}: {
  status: HealthStatus
  origin: string
  timezone: string
}) {
  const [state, formAction, pending] = useActionState<HealthTokenState>(
    createHealthToken,
    { status: 'idle' },
  )
  const endpoint = `${origin}/api/health`

  return (
    <section className="mt-10">
      <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">Apple Health</h2>
      <div className="mt-3 space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Команда на iPhone раз в день присылает из Здоровья:{' '}
          {HEALTH_METRICS.map((metric) => metric.name.toLowerCase()).join(', ')}. Еду туда
          пишет Yazio. Каждое появится отдельным показателем, ненужное можно убрать в архив.
        </p>

        {status.hasToken && state.status !== 'created' ? (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Ключ создан {status.createdAt ? formatTime(status.createdAt, timezone) : ''}.{' '}
            {status.lastUsedAt
              ? `Последние данные пришли ${formatTime(status.lastUsedAt, timezone)}.`
              : 'Данные с iPhone ещё не приходили.'}
          </p>
        ) : null}

        {state.status === 'created' ? (
          <div className="space-y-3 rounded-lg bg-emerald-50 p-3 dark:bg-emerald-950">
            <p className="text-sm text-emerald-900 dark:text-emerald-100">
              Ключ создан. Он показывается один раз: вставьте его в команду сейчас. Если
              потеряется, просто создайте новый.
            </p>
            <CopyRow label="Адрес для команды" value={endpoint} />
            <CopyRow label="Заголовок Authorization" value={`Bearer ${state.token}`} />
          </div>
        ) : null}

        {state.status === 'error' ? (
          <p className="text-sm text-red-700 dark:text-red-300">{state.message}</p>
        ) : null}

        <form action={formAction}>
          <button
            type="submit"
            disabled={pending}
            className={status.hasToken || state.status === 'created' ? buttonClass : primaryClass}
          >
            {pending
              ? 'Создаю…'
              : status.hasToken || state.status === 'created'
                ? 'Создать новый ключ'
                : 'Создать ключ для iPhone'}
          </button>
        </form>
        {status.hasToken ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Новый ключ отключает старый: команду на телефоне нужно будет обновить.
          </p>
        ) : null}
      </div>
    </section>
  )
}
