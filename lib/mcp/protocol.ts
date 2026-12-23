import { z } from 'zod'

/**
 * Протокол MCP поверх обычного HTTP — ровно та часть, что нужна для
 * инструментов: знакомство, список, вызов. Сессий и потоков нет: каждый запрос
 * самостоятельный, поэтому работает на функциях Vercel без хранения состояния.
 */

const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'] as const

export type ToolAnnotations = {
  readOnlyHint: boolean
  destructiveHint: boolean
  idempotentHint: boolean
  openWorldHint: boolean
}

export type McpTool = {
  name: string
  title: string
  description: string
  schema: z.ZodType
  annotations: ToolAnnotations
  /** Аргументы уже проверены схемой. Ошибка с понятным текстом — ToolError. */
  run: (args: never) => Promise<unknown>
}

/** Ошибка, текст которой можно показать: Claude перескажет её человеку. */
export class ToolError extends Error {}

/** Инструмент с типами аргументов, выведенными из схемы. */
export function defineTool<S extends z.ZodType>(
  tool: Omit<McpTool, 'schema' | 'run'> & { schema: S; run: (args: z.infer<S>) => Promise<unknown> },
): McpTool {
  return tool as unknown as McpTool
}

export type RpcResponse = {
  jsonrpc: '2.0'
  id: string | number | null
  result?: unknown
  error?: { code: number; message: string }
}

const requestSchema = z.object({
  jsonrpc: z.literal('2.0'),
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string(),
  params: z.record(z.string(), z.unknown()).optional(),
})

const callSchema = z.object({
  name: z.string(),
  arguments: z.record(z.string(), z.unknown()).optional(),
})

export type ServerInfo = { name: string; title: string; version: string; instructions: string }

function describeIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 5)
    .map((issue) => (issue.path.length > 0 ? `${issue.path.join('.')}: ${issue.message}` : issue.message))
    .join('; ')
}

function toolText(value: unknown, isError = false) {
  return {
    content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }],
    ...(isError ? { isError: true } : {}),
  }
}

async function callTool(tools: readonly McpTool[], params: unknown): Promise<unknown | null> {
  const call = callSchema.safeParse(params)
  if (!call.success) return null
  const tool = tools.find((item) => item.name === call.data.name)
  if (!tool) return null

  const args = tool.schema.safeParse(call.data.arguments ?? {})
  if (!args.success) return toolText(`Неверные данные — ${describeIssues(args.error)}`, true)

  try {
    return toolText(await tool.run(args.data as never))
  } catch (error) {
    if (error instanceof ToolError) return toolText(error.message, true)
    // Подробности — в лог сервера, наружу только общий текст.
    console.error(`mcp ${tool.name}:`, error instanceof Error ? error.message : 'неизвестная ошибка')
    return toolText('Трекер не смог выполнить запрос. Проверь состояние через get_today, прежде чем повторять.', true)
  }
}

/** Ответ на одно сообщение; null — это уведомление, отвечать нечего. */
export async function handleRpc(
  message: unknown,
  tools: readonly McpTool[],
  info: ServerInfo,
): Promise<RpcResponse | null> {
  const parsed = requestSchema.safeParse(message)
  if (!parsed.success) {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } }
  }
  const { id, method, params } = parsed.data
  if (id === undefined) return null

  const ok = (result: unknown): RpcResponse => ({ jsonrpc: '2.0', id, result })

  switch (method) {
    case 'initialize': {
      const asked = params?.protocolVersion
      const version = PROTOCOL_VERSIONS.find((item) => item === asked) ?? PROTOCOL_VERSIONS[0]
      return ok({
        protocolVersion: version,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: info.name, title: info.title, version: info.version },
        instructions: info.instructions,
      })
    }
    case 'ping':
      return ok({})
    case 'tools/list':
      return ok({
        tools: tools.map((tool) => ({
          name: tool.name,
          title: tool.title,
          description: tool.description,
          inputSchema: z.toJSONSchema(tool.schema, { io: 'input', target: 'draft-7' }),
          annotations: { title: tool.title, ...tool.annotations },
        })),
      })
    case 'tools/call': {
      const result = await callTool(tools, params)
      if (result === null) {
        return { jsonrpc: '2.0', id, error: { code: -32602, message: 'Unknown tool' } }
      }
      return ok(result)
    }
    default:
      return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } }
  }
}
