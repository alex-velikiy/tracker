import { AsyncLocalStorage } from 'node:async_hooks'

/**
 * Запрос от Claude приходит без кук — с токеном в заголовке Authorization.
 * Чтобы инструменты пользовались теми же функциями, что и сайт (отметки,
 * суммы, план), токен кладётся в контекст запроса, а createClient() и
 * requireUser() берут его оттуда. Права проверяет база: это обычный токен
 * пользователя, и RLS действует как всегда.
 *
 * AsyncLocalStorage, а не переменная модуля: один процесс обслуживает
 * несколько запросов сразу, и токен одного не должен достаться другому.
 */
export type BearerSession = {
  token: string
  user: { id: string; email: string | null }
  /**
   * Номер этого запроса. Уходит в базу заголовком, и по нему все правки одного
   * вызова отменяются вместе (миграция 21).
   */
  callId: string
}

const storage = new AsyncLocalStorage<BearerSession>()

export function runWithBearer<T>(session: BearerSession, run: () => Promise<T>): Promise<T> {
  return storage.run(session, run)
}

export function currentBearer(): BearerSession | undefined {
  return storage.getStore()
}
