import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { defineTool, handleRpc, ToolError, type RpcResponse } from '@/lib/mcp/protocol'

const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
const info = { name: 't', title: 'T', version: '1', instructions: 'i' }
const tools = [
  defineTool({
    name: 'double',
    title: 'Удвоить',
    description: 'd',
    schema: z.object({ n: z.number() }),
    annotations,
    run: async ({ n }) => ({ result: n * 2 }),
  }),
  defineTool({
    name: 'fails',
    title: 'Падает',
    description: 'd',
    schema: z.object({ known: z.boolean() }),
    annotations,
    run: async ({ known }) => {
      throw known ? new ToolError('понятная причина') : new Error('секретные подробности')
    },
  }),
]
const rpc = (method: string, params?: object) => handleRpc({ jsonrpc: '2.0', id: 1, method, params }, tools, info)
const call = async (name: string, args: object) =>
  (await rpc('tools/call', { name, arguments: args }))?.result as { content: { text: string }[]; isError?: boolean }

describe('MCP', () => {
  it('знакомство: версия клиента, а незнакомая — на последнюю свою', async () => {
    const version = (response: RpcResponse | null) => (response?.result as { protocolVersion: string }).protocolVersion
    expect(version(await rpc('initialize', { protocolVersion: '2025-06-18' }))).toBe('2025-06-18')
    expect(version(await rpc('initialize', { protocolVersion: '2099-01-01' }))).toBe('2025-11-25')
  })

  it('на уведомление ответа нет', async () => {
    expect(await handleRpc({ jsonrpc: '2.0', method: 'notifications/initialized' }, tools, info)).toBeNull()
  })

  it('список инструментов со схемой', async () => {
    const list = (await rpc('tools/list'))?.result as { tools: { name: string; inputSchema: { type: string } }[] }
    expect(list.tools.map((tool) => tool.name)).toEqual(['double', 'fails'])
    expect(list.tools[0]?.inputSchema.type).toBe('object')
  })

  it('вызов и ошибка в данных', async () => {
    expect((await call('double', { n: 4 })).content[0]?.text).toBe('{"result":8}')
    expect((await call('double', { n: '4' })).isError).toBe(true)
  })

  it('понятная ошибка видна, внутренняя — нет', async () => {
    const silent = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await call('fails', { known: true })).content[0]?.text).toBe('понятная причина')
    expect((await call('fails', { known: false })).content[0]?.text).not.toContain('секретные')
    silent.mockRestore()
  })

  it('неизвестное и мусор — ошибки протокола', async () => {
    expect((await rpc('tools/call', { name: 'нет' }))?.error?.code).toBe(-32602)
    expect((await rpc('resources/list'))?.error?.code).toBe(-32601)
    expect((await handleRpc([], tools, info))?.error?.code).toBe(-32600)
  })
})
