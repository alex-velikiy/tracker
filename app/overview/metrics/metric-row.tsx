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
  'rounded-xl px-2 py-1 text-sm text-ink-2 transition-colors hover:bg-sunken'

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
    <li className="card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            style={sphereColorVars(metric.color)}
            className="sphere-bg size-3 shrink-0 rounded-full"
          />
          <div>
            <p className="font-medium text-ink">
              {metric.name}
              {metric.unit ? <span className="font-normal text-muted">, {metric.unit}</span> : null}
            </p>
            <p className="text-xs text-muted">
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
        <div className="mt-4 border-t border-line pt-4">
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
        className="w-full rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm text-ink-2 transition-colors hover:border-line-strong hover:bg-sunken"
      >
        + Добавить показатель
      </button>
    )
  }

  return (
    <div className="card p-4">
      <h2 className="mb-4 font-semibold text-ink">Новый показатель</h2>
      <MetricForm
        action={createMetric}
        submitLabel="Создать"
        onSuccess={() => setIsOpen(false)}
        onCancel={() => setIsOpen(false)}
      />
    </div>
  )
}
