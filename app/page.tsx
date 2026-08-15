import { redirect } from 'next/navigation'

import { signOut } from '@/app/auth/actions'
import { createClient } from '@/lib/supabase/server'

export default async function DashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // proxy.ts уже отсекает неавторизованных; здесь это вторая линия — страница
  // не должна зависеть от того, попала ли она под matcher.
  if (!user) redirect('/login')

  // Обе строки создаёт триггер on_auth_user_created при регистрации.
  // Читаются они под RLS, то есть заодно это проверка, что политики пускают
  // пользователя к своим данным.
  const [{ data: settings }, { data: season }] = await Promise.all([
    supabase
      .from('user_settings')
      .select('timezone, day_cutoff_hour, last_processed_date')
      .single(),
    supabase
      .from('seasons')
      .select('name, start_date, length_days')
      .is('ended_at', null)
      .single(),
  ])

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-12">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">
            Tracker
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {user.email}
          </p>
        </div>

        <form action={signOut}>
          <button
            type="submit"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Выйти
          </button>
        </form>
      </header>

      <section className="mt-10 space-y-4">
        <div className="rounded-xl border border-slate-200 p-5 dark:border-slate-800">
          <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">
            Сезон
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {season
              ? `${season.name} · с ${season.start_date} · ${season.length_days} дней`
              : 'Активного сезона нет'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 p-5 dark:border-slate-800">
          <h2 className="text-sm font-medium text-slate-900 dark:text-slate-100">
            Настройки
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {settings
              ? `${settings.timezone} · день начинается в ${settings.day_cutoff_hour}:00 · закрыто по ${settings.last_processed_date ?? '—'}`
              : 'Настройки не найдены'}
          </p>
        </div>
      </section>

      <p className="mt-10 text-sm text-slate-500 dark:text-slate-400">
        Этап 1 завершён: схема, RLS и вход. Сферы, задачи и чек-лист появятся на
        этапах 2–3.
      </p>
    </main>
  )
}
