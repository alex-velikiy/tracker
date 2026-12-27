import { describe, expect, it } from 'vitest'

import { describeChanges, keep } from '@/lib/mcp/diff'

describe('правка из чата', () => {
  it('непереданное остаётся, null очищает', () => {
    expect(keep(undefined, 5)).toBe(5)
    expect(keep<number | null>(null, 5)).toBeNull()
    expect(keep(0, 5)).toBe(0)
  })

  it('в журнал попадает только изменившееся', () => {
    expect(describeChanges([['XP', 10, 15], ['название', 'Бег', 'Бег'], ['минимум', 3, null]])).toBe('XP 10 → 15, минимум 3 → нет')
    expect(describeChanges([['в архиве', false, true]])).toBe('в архиве нет → да')
    expect(describeChanges([['XP', 10, 10]])).toBe('без изменений')
  })
})
