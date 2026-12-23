import type { Metadata } from 'next'

import { LoginForm } from '@/app/login/login-form'
import { safeNextPath } from '@/lib/auth/next-path'

export const metadata: Metadata = {
  title: 'Вход — Tracker',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>
}) {
  const { next, error } = await searchParams

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6 py-12">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">
          Tracker
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Вход по ссылке из письма — пароль не нужен.
        </p>
      </div>

      <div className="mt-8">
        <LoginForm next={safeNextPath(next)} />
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      ) : null}
    </main>
  )
}
