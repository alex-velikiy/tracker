import { describe, expect, it } from 'vitest'

import { formatDelta, STATUS_LABELS } from '@/lib/format/status'
import { entryStatusSchema } from '@/lib/types/domain'

describe('STATUS_LABELS', () => {
  it('покрывает все статусы журнала', () => {
    // если в enum добавится статус, а подпись забудут — тест упадёт
    for (const status of entryStatusSchema.options) {
      expect(STATUS_LABELS[status]).toBeTruthy()
    }
  })

  it('не содержит лишних ключей', () => {
    expect(Object.keys(STATUS_LABELS).sort()).toEqual(
      [...entryStatusSchema.options].sort(),
    )
  })
})

describe('formatDelta', () => {
  it('показывает знак', () => {
    expect(formatDelta(15)).toBe('+15')
    expect(formatDelta(-5)).toBe('−5')
    expect(formatDelta(0)).toBe('0')
  })

  it('использует типографский минус, а не дефис', () => {
    expect(formatDelta(-5)).toContain('−')
    expect(formatDelta(-5)).not.toContain('-')
  })
})
