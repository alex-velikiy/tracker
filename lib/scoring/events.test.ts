import { describe, expect, it } from 'vitest'

import { activeEventCount, EVENT_UNDO_NOTE, lastActiveEvent } from '@/lib/scoring/events'
import type { Entry } from '@/lib/types/domain'

let clock = 0
function entry(patch: Partial<Entry>): Entry {
  clock += 1
  return {
    id: `e${clock}`,
    userId: 'u',
    sphereId: 's',
    taskId: 't',
    seasonId: 'season',
    date: '2026-12-24',
    status: 'adhoc',
    xpDelta: -20,
    note: null,
    createdAt: `2026-12-24T10:00:${String(clock).padStart(2, '0')}Z`,
    ...patch,
  }
}

describe('отмена разового события', () => {
  it('берёт последнюю неотменённую отметку', () => {
    const first = entry({})
    const second = entry({})
    const undo = entry({ status: 'adjustment', xpDelta: 20, note: EVENT_UNDO_NOTE })

    expect(lastActiveEvent([first, second], 't', '2026-12-24')?.id).toBe(second.id)
    expect(lastActiveEvent([undo, second, first], 't', '2026-12-24')?.id).toBe(first.id)
    expect(activeEventCount([first, second, undo], 't', '2026-12-24')).toBe(1)
  })

  it('не трогает другие дни, другие события и обычные корректировки', () => {
    const other = entry({ taskId: 'x' })
    const yesterday = entry({ date: '2026-12-23' })
    const manual = entry({ status: 'adjustment', note: 'Переотметка' })

    expect(lastActiveEvent([other, yesterday, manual], 't', '2026-12-24')).toBeNull()
    expect(activeEventCount([other, yesterday, manual], 't', '2026-12-24')).toBe(0)
  })
})
