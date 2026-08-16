import Link from 'next/link'

import { Nav } from '@/components/nav'
import { listSpheres, splitByArchived } from '@/lib/db/spheres'
import { countActiveTasksBySphere, listTasks } from '@/lib/db/tasks'
import { requireUser } from '@/lib/supabase/auth'

export default async function DashboardPage() {
  await requireUser()

  const [spheres, tasks] = await Promise.all([listSpheres(), listTasks()])
  const { active } = splitByArchived(spheres)
  const taskCounts = countActiveTasksBySphere(tasks)

  const dailyCount = tasks.filter(
    (task) => task.archivedAt === null && task.kind === 'daily',
  ).length

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/" />

      <h1 className="mt-8 text-2xl font-semibold text-slate-900 dark:text-slate-50">
        Дашборд
      </h1>

      {active.length === 0 ? (
        <div className="mt-6 rounded-xl border border-slate-200 px-4 py-8 text-center dark:border-slate-800">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Система пустая — её нужно настроить под себя.
          </p>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Начните со{' '}
            <Link href="/spheres" className="underline underline-offset-2">
              сфер
            </Link>
            , потом заведите{' '}
            <Link href="/tasks" className="underline underline-offset-2">
              события
            </Link>
            .
          </p>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {active.map((sphere) => (
            <li
              key={sphere.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
            >
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  style={{ backgroundColor: sphere.color }}
                  className="size-3 shrink-0 rounded-full"
                />
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-50">
                    {sphere.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {sphere.xpPerLevel} XP на уровень · пол {sphere.hpFloor}
                  </p>
                </div>
              </div>

              <span className="text-xs text-slate-500 dark:text-slate-400">
                событий: {taskCounts.get(sphere.id) ?? 0}
              </span>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-8 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-500 dark:bg-slate-900 dark:text-slate-400">
        Этап 2: настройка сфер и событий. Отметки, XP и уровни появятся на этапе 3
        — тогда здесь будет чек-лист
        {dailyCount > 0 ? ` из ваших ${dailyCount} ежедневных событий` : ''}, а не
        этот список.
      </p>
    </main>
  )
}
