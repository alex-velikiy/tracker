'use client'

import { useState } from 'react'

import { archiveMetric, createMetric, updateMetric } from '@/app/overview/actions'
import { MetricForm } from '@/app/overview/metrics/metric-form'
import { formatLongDate } from '@/lib/format/date'
import { formatWithUnit } from '@/lib/format/number'
import { goalMode } from '@/lib/metrics/summary'
import type { Metric } from '@/lib/types/domain'
import { sphereColorVars } from '@/lib/ui/sphere-colors'

const textButtonClass =
  'rounded-lg px-2 py-1 text-sm text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'

function goalLabel(metric: Metric): string {
  const mode = goalMode(metric)
  if (mode === 'trend' && metric.targetValue !== null && metric.targetDate !== null) {
    return `цель ${formatWithUnit(metric.targetValue, metric.unit)} к ${formatLongDate(metric.targetDate)} ${metric.targetDate.slice(0, 4)}`
  }
  if (mode === 'norm' && metric.targetValue !== null) {
    return `норма ${metric.higherIsBetter ? 'от' : 'до'} ${formatWithUnit(metric.targetValue, metric.unit)} в день`
  }
  return 'без цели'
}

export function MetricRow({ metric }: { metric: Metric }) {
  const [isEditing, setIsEditing] = useState(false)

  return (
    <li className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            style={sphereColorVars(metric.color)}
            className="sphere-bg size-3 shrink-0 rounded-full"
          />
          <div>
            <p className="font-medium text-slate-900 dark:text-slate-50">
              {metric.name}
              {metric.unit ? <span className="font-normal text-slate-500">, {metric.unit}</span> : null}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {goalLabel(metric)}
              {metric.source === 'whoop'
                ? ' · из WHOOP'
                : metric.source === 'health'
                  ? ' · из Apple Health'
                  : metric.quickEntry
                  ? ''
                  : ' · не в быстром вводе'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setIsEditing((value) => !value)} className={textButtonClass}>
            {isEditing ? 'Свернуть' : 'Изменить'}
          </button>
          <form
            action={archiveMetric}
            onSubmit={(event) => {
              if (!window.confirm(`Архивировать «${metric.name}»? Замеры сохранятся.`)) {
                event.preventDefault()
              }
            }}
          >
            <input type="hidden" name="id" value={metric.id} />
            <button type="submit" className={textButtonClass}>
              В архив
            </button>
          </form>
        </div>
      </div>

      {isEditing ? (
        <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
          <MetricForm
            action={updateMetric}
            metric={metric}
            submitLabel="Сохранить"
            onSuccess={() => setIsEditing(false)}
            onCancel={() => setIsEditing(false)}
          />
        </div>
      ) : null}
    </li>
  )
}

export function AddMetric() {
  const [isOpen, setIsOpen] = useState(false)

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="w-full rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-600 transition-colors hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-900"
      >
        + Добавить показатель
      </button>
    )
  }

  return (
    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h2 className="mb-4 text-sm font-medium text-slate-900 dark:text-slate-100">Новый показатель</h2>
      <MetricForm
        action={createMetric}
        submitLabel="Создать"
        onSuccess={() => setIsOpen(false)}
        onCancel={() => setIsOpen(false)}
      />
    </div>
  )
}
