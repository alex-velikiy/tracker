import Link from 'next/link'

import { Ring } from '@/components/ring'
import { sphereProgress } from '@/lib/scoring/xp'
import type { Sphere } from '@/lib/types/domain'
import { sphereColorVars } from '@/lib/ui/sphere-colors'

/** Сферы кольцами: уровень внутри, дуга — путь до следующего. */
export function SphereGrid({ spheres, totals }: { spheres: readonly Sphere[]; totals: ReadonlyMap<string, number> }) {
  return (
    <section className="card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-semibold text-ink">Сферы</h2>
        <Link href="/history" className="text-xs text-muted underline-offset-2 hover:underline">
          история
        </Link>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-4">
        {spheres.map((sphere) => {
          const progress = sphereProgress({
            rawXp: totals.get(sphere.id) ?? 0,
            hpFloor: sphere.hpFloor,
            xpPerLevel: sphere.xpPerLevel,
            levelGrowthPercent: sphere.levelGrowthPercent,
          })
          const isNegative = progress.displayXp < 0
          return (
            <li key={sphere.id} className="flex items-center gap-3" style={sphereColorVars(sphere.color)}>
              <Ring percent={isNegative ? 0 : progress.percent} size={48} stroke={5} className="sphere-text">
                <span className="text-sm font-bold tabular-nums text-ink">{progress.level}</span>
              </Ring>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-ink">{sphere.name}</span>
                <span className="block text-xs tabular-nums text-muted">
                  {isNegative ? `${progress.displayXp} XP` : `ещё ${progress.levelSize - progress.intoLevel} XP`}
                </span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
