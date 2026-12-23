'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'

import type { FormState } from '@/lib/actions/state'
import { isAllowedCallback } from '@/lib/oauth/redirect'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'

const decisionSchema = z.object({
  authorizationId: z.string().min(1).max(200),
  decision: z.enum(['approve', 'deny']),
})

const EXPIRED = 'Запрос устарел: он действует 10 минут. Вернитесь в Claude и нажмите «Подключить» ещё раз.'

export async function decideConsent(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = decisionSchema.safeParse({
    authorizationId: formData.get('authorizationId'),
    decision: formData.get('decision'),
  })
  if (!parsed.success) return { status: 'error', message: EXPIRED }
  const { authorizationId, decision } = parsed.data

  await requireUser()
  const supabase = await createClient()

  // Адрес проверяется заново: форму можно прислать и мимо страницы.
  const { data: details, error: detailsError } = await supabase.auth.oauth.getAuthorizationDetails(authorizationId)
  if (detailsError || !details) return { status: 'error', message: EXPIRED }
  const callback = 'redirect_url' in details ? details.redirect_url : details.redirect_uri
  if (!isAllowedCallback(callback)) return { status: 'error', message: 'Этому приложению доступ не выдаётся.' }
  if ('redirect_url' in details) redirect(details.redirect_url)

  const { data, error } =
    decision === 'approve'
      ? await supabase.auth.oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true })
      : await supabase.auth.oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true })
  if (error || !data || !isAllowedCallback(data.redirect_url)) return { status: 'error', message: EXPIRED }

  redirect(data.redirect_url)
}
