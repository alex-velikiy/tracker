import { toWorkoutDay, toWorkoutExercise, toWorkoutSet } from '@/lib/db/mappers'
import { fetchAllPages } from '@/lib/db/paginate'
import { createClient } from '@/lib/supabase/server'
import type { WorkoutDay, WorkoutExercise, WorkoutSet } from '@/lib/types/domain'

/**
 * Чтение тренировок. Фильтр по user_id делает RLS.
 *
 * Упражнения грузятся вместе с архивными: по ним ищется прошлый результат,
 * когда программу переписали и у упражнения новый id.
 */
export async function listWorkoutProgram(): Promise<{
  days: WorkoutDay[]
  exercises: WorkoutExercise[]
}> {
  const supabase = await createClient()
  const [days, exercises] = await Promise.all([
    supabase.from('workout_days').select('*').order('weekday', { ascending: true }),
    supabase.from('workout_exercises').select('*').order('sort_order', { ascending: true }),
  ])

  if (days.error) throw new Error(`Не удалось загрузить программу: ${days.error.message}`)
  if (exercises.error) throw new Error(`Не удалось загрузить упражнения: ${exercises.error.message}`)

  return { days: days.data.map(toWorkoutDay), exercises: exercises.data.map(toWorkoutExercise) }
}

export async function listWorkoutSetsFrom(fromDate: string): Promise<WorkoutSet[]> {
  const supabase = await createClient()
  const rows = await fetchAllPages(
    (from, to) =>
      supabase
        .from('workout_sets')
        .select('*')
        .gte('date', fromDate)
        .order('date', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to),
    'Не удалось загрузить подходы',
  )

  return rows.map(toWorkoutSet)
}

/** Всё — для выгрузки. */
export async function listAllWorkoutSets(): Promise<WorkoutSet[]> {
  return listWorkoutSetsFrom('1970-01-01')
}
