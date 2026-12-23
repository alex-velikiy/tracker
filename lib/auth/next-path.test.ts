import { describe, expect, it } from 'vitest'

import { safeNextPath } from '@/lib/auth/next-path'

describe('safeNextPath', () => {
  it('пропускает пути сайта вместе с параметрами', () => {
    expect(safeNextPath('/finance')).toBe('/finance')
    expect(safeNextPath('/oauth/consent?authorization_id=abc')).toBe('/oauth/consent?authorization_id=abc')
  })

  it('не пускает на чужой сайт', () => {
    for (const value of ['//evil.example', '/\\evil.example', 'https://evil.example', '/\t/evil.example', '', null, undefined]) {
      expect(safeNextPath(value)).toBeUndefined()
    }
  })
})
