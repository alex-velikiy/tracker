import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { ConsentForm } from '@/app/oauth/consent/consent-form'
import { isAllowedCallback } from '@/lib/oauth/redirect'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = {
  title: 'Доступ для Claude — Tracker',
}

const CAN = [
  'видеть привычки, показатели, план, сферы, спорт и суммы в финансах',
  'отмечать привычки и события за сегодня',
  'записывать замеры и новые суммы',
  'добавлять и отмечать пункты плана',
]
const CANNOT = [
  'удалять записи, менять привычки, веса, счета и настройки',
  'видеть ключи WHOOP и Apple Health',
  'переводить деньги: в трекере только цифры',
]

function Message({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="mt-6 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
      {children}
    </p>
  )
}

/** Сюда приводит Supabase, когда Claude просит доступ к трекеру. */
export default async function ConsentPage({
  searchParams,
}: {
  searchParams: Promise<{ authorization_id?: string | string[] }>
}) {
  const user = await requireUser()
  const { authorization_id: raw } = await searchParams
  const authorizationId = typeof raw === 'string' ? raw : null

  const supabase = await createClient()
  const { data: details } = authorizationId
    ? await supabase.auth.oauth.getAuthorizationDetails(authorizationId)
    : { data: null }

  let body: React.ReactNode
  if (!authorizationId || !details) {
    body = <Message>Запрос не найден или устарел: он действует 10 минут. Вернитесь в Claude и подключите трекер ещё раз.</Message>
  } else if ('redirect_url' in details) {
    // Доступ этому приложению уже выдан — Supabase сразу отдаёт адрес возврата.
    if (isAllowedCallback(details.redirect_url)) redirect(details.redirect_url)
    body = <Message>Приложение просит отправить доступ не в Claude. Запрос отклонён.</Message>
  } else if (!isAllowedCallback(details.redirect_uri)) {
    body = <Message>Приложение просит отправить доступ не в Claude, поэтому подключить его нельзя. Закройте эту страницу.</Message>
  } else {
    body = (
      <>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Claude ({new URL(details.redirect_uri).hostname}) сможет заполнять трекер за вас. Вы вошли как {user.email}.
        </p>
        <h2 className="mt-6 text-sm font-medium text-slate-900 dark:text-slate-100">Сможет</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
          {CAN.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <h2 className="mt-4 text-sm font-medium text-slate-900 dark:text-slate-100">Не сможет</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
          {CANNOT.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <ConsentForm authorizationId={authorizationId} />
        <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
          Разрешайте, только если сами сейчас подключаете трекер в Claude. Отключить можно в любой момент: Настройки → Claude.
        </p>
      </>
    )
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6 py-12">
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">Доступ для Claude</h1>
      {body}
    </main>
  )
}
