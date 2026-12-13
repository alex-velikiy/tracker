import { sphereProgress } from '@/lib/scoring/xp'
import type { Sphere } from '@/lib/types/domain'
import { sphereColorVars } from '@/lib/ui/sphere-colors'

/** Полоса прогресса сферы: уровень и XP внутри уровня. Общая для дашборда и обзора. */
export function SphereBar({ sphere, rawXp }: { sphere: Sphere; rawXp: number }) {
  const progress = sphereProgress({
    rawXp,
    hpFloor: sphere.hpFloor,
    xpPerLevel: sphere.xpPerLevel,
    levelGrowthPercent: sphere.levelGrowthPercent,
  })
  const isNegative = progress.displayXp < 0

  return (
    <li className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden
            style={sphereColorVars(sphere.color)}
            className="sphere-bg size-2.5 shrink-0 rounded-full"
          />
          <span className="truncate font-medium text-slate-900 dark:text-slate-50">
            {sphere.name}
          </span>
          <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
            ур. {progress.level}
          </span>
        </span>

        <span
          className={`shrink-0 text-xs tabular-nums ${
            isNegative
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {isNegative
            ? `${progress.displayXp} XP`
            : `${progress.intoLevel} / ${progress.levelSize} XP`}
        </span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className="sphere-bg h-full rounded-full transition-[width]"
          style={{
            width: `${isNegative ? 0 : progress.percent}%`,
            ...sphereColorVars(sphere.color),
          }}
        />
      </div>

      {progress.isAtFloor ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Достигнут пол — ниже не опустится. Одной хорошей недели хватит, чтобы
          выбраться.
        </p>
      ) : null}
    </li>
  )
}
