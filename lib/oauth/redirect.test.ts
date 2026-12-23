import { describe, expect, it } from 'vitest'

import { isAllowedCallback } from '@/lib/oauth/redirect'

describe('isAllowedCallback', () => {
  it('пускает адрес Claude, в том числе с кодом в параметрах', () => {
    expect(isAllowedCallback('https://claude.ai/api/mcp/auth_callback')).toBe(true)
    expect(isAllowedCallback('https://claude.com/api/mcp/auth_callback?code=1&state=2')).toBe(true)
  })

  it('не пускает похожие и чужие адреса', () => {
    for (const uri of [
      'https://claude.ai.evil.example/api/mcp/auth_callback',
      'https://evil.example/?u=https://claude.ai/api/mcp/auth_callback',
      'https://claude.ai@evil.example/api/mcp/auth_callback',
      'https://user:pass@claude.ai/api/mcp/auth_callback',
      'http://claude.ai/api/mcp/auth_callback',
      'https://claude.ai:8443/api/mcp/auth_callback',
      'https://claude.ai/other',
      'http://localhost:3000/callback',
      'javascript:alert(1)',
      '',
      null,
    ]) {
      expect(isAllowedCallback(uri)).toBe(false)
    }
  })
})
