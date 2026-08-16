import type { Metadata } from 'next'

import { restoreSphere } from '@/app/spheres/actions'
import { AddSphere } from '@/app/spheres/add-sphere'
import { SphereCard } from '@/app/spheres/sphere-card'
import { Nav } from '@/components/nav'
import { listSpheres, splitByArchived } from '@/lib/db/spheres'
import { countActiveTasksBySphere, listTasks } from '@/lib/db/tasks'
import { requireUser } from '@/lib/supabase/auth'
import { sphereColorVars } from '@/lib/ui/sphere-colors'
import { SOFT_SPHERE_LIMIT } from '@/lib/validation/spheres'

export const metadata: Metadata = {
  title: 'Сферы — Tracker',
}

export default async function SpheresPage() {
  await requireUser()

  const [spheres, tasks] = await Promise.all([listSpheres(), listTasks()])
  const { active, archived } = splitByArchived(spheres)
  const taskCounts = countActiveTasksBySphere(tasks)

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-8">
      <Nav current="/spheres" />

      <div className="mt-8 space-y-2">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">Сферы</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Направления, по которым копится опыт. Порядок здесь задаёт порядок на
          дашборде.
        </p>
      </div>

      {active.length > SOFT_SPHERE_LIMIT ? (
        <p className="mt-6 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Активных сфер: {active.length}. Больше {SOFT_SPHERE_LIMIT} обычно не
          выдерживает даже мотивированный человек — внимание размазывается, и
          через пару недель не двигается ни одна. Стоит часть отправить в архив.
        </p>
      ) : null}

      <section className="mt-6 space-y-3">
        {active.length === 0 ? (
          <p className="rounded-xl border border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Сфер пока нет. Начните с одной-двух — например, «Здоровье» и «Работа».
          </p>
        ) : (
          <ul className="space-y-3">
            {active.map((sphere, index) => (
              <SphereCard
                key={sphere.id}
                sphere={sphere}
                activeTaskCount={taskCounts.get(sphere.id) ?? 0}
                isFirst={index === 0}
                isLast={index === active.length - 1}
              />
            ))}
          </ul>
        )}

        <AddSphere atSoftLimit={active.length >= SOFT_SPHERE_LIMIT} />
      </section>

      {archived.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Архив
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Данные сохранены: архивная сфера не влияет на текущий сезон, но её
            история остаётся в журнале.
          </p>

          <ul className="mt-3 space-y-2">
            {archived.map((sphere) => (
              <li
                key={sphere.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-800"
              >
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden
                    style={sphereColorVars(sphere.color)}
                    className="sphere-bg size-3 shrink-0 rounded-full opacity-50"
                  />
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    {sphere.name}
                  </span>
                </div>

                <form action={restoreSphere}>
                  <input type="hidden" name="id" value={sphere.id} />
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
