import type { Metadata } from 'next'
import Link from 'next/link'

import { restoreTask } from '@/app/tasks/actions'
import { AddTask } from '@/app/tasks/add-task'
import { TaskCard } from '@/app/tasks/task-card'
import { Nav } from '@/components/nav'
import { listSpheres, splitByArchived } from '@/lib/db/spheres'
import { listTasks } from '@/lib/db/tasks'
import { requireUser } from '@/lib/supabase/auth'
import { sphereColorVars } from '@/lib/ui/sphere-colors'

export const metadata: Metadata = {
  title: 'События — Tracker',
}

export default async function TasksPage() {
  await requireUser()

  const [spheres, tasks] = await Promise.all([listSpheres(), listTasks()])
  const { active: activeSpheres } = splitByArchived(spheres)

  const activeTasks = tasks.filter((task) => task.archivedAt === null)
  const archivedTasks = tasks.filter((task) => task.archivedAt !== null)

  // Сферы нужны и для группировки, и для выпадающего списка в форме.
  const sphereById = new Map(spheres.map((sphere) => [sphere.id, sphere]))

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/tasks" />

      <div className="mt-8 space-y-2">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">
          События
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          То, что начисляет и списывает XP. Веса — гипотеза: первые две недели их
          придётся править, и это нормально.
        </p>
      </div>

      {activeSpheres.length === 0 ? (
        <p className="mt-6 rounded-xl border border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Сначала нужна хотя бы одна сфера —{' '}
          <Link href="/spheres" className="underline underline-offset-2">
            создайте её
          </Link>
          , события крепятся к ней.
        </p>
      ) : (
        <div className="mt-6 space-y-8">
          {activeSpheres.map((sphere) => {
            const sphereTasks = activeTasks.filter((task) => task.sphereId === sphere.id)

            return (
              <section key={sphere.id} className="space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <span
                    aria-hidden
                    style={sphereColorVars(sphere.color)}
                    className="sphere-bg size-3 shrink-0 rounded-full"
                  />
                  {sphere.name}
                </h2>

                {sphereTasks.length === 0 ? (
                  <p className="rounded-xl border border-slate-200 px-4 py-5 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    Событий пока нет
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {sphereTasks.map((task) => (
                      <TaskCard key={task.id} task={task} spheres={activeSpheres} />
                    ))}
                  </ul>
                )}

                <AddTask
                  spheres={activeSpheres}
                  defaultSphereId={sphere.id}
                  label={`+ Добавить в «${sphere.name}»`}
                />
              </section>
            )
          })}
        </div>
      )}

      {archivedTasks.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Архив
          </h2>
          <ul className="mt-3 space-y-2">
            {archivedTasks.map((task) => (
              <li
                key={task.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-800"
              >
                <span className="text-sm text-slate-500 dark:text-slate-400">
                  {task.title}
                  <span className="ml-2 text-xs">
                    {sphereById.get(task.sphereId)?.name}
                  </span>
                </span>

                <form action={restoreTask}>
                  <input type="hidden" name="id" value={task.id} />
                  <button
                    type="submit"
                    className="rounded-lg px-2 py-1 text-sm text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Вернуть
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  )
}
