'use server'

import { revalidatePath } from 'next/cache'

import { validationFailed, type FormState } from '@/lib/actions/state'
import { listSpheres } from '@/lib/db/spheres'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import {
  sphereIdSchema,
  sphereInputSchema,
  sphereReorderSchema,
  sphereUpdateSchema,
} from '@/lib/validation/spheres'

function refresh() {
  revalidatePath('/spheres')
  revalidatePath('/tasks')
  revalidatePath('/')
}

function readSphereForm(formData: FormData) {
  return {
    name: formData.get('name'),
    color: formData.get('color'),
    xpPerLevel: formData.get('xpPerLevel'),
    levelGrowthPercent: formData.get('levelGrowthPercent'),
    hpFloor: formData.get('hpFloor'),
  }
}

export async function createSphere(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = sphereInputSchema.safeParse(readSphereForm(formData))
  if (!parsed.success) return validationFailed(parsed.error)

  const user = await requireUser()
  const supabase = await createClient()

  // Новая сфера встаёт в конец списка.
  const spheres = await listSpheres()
  const sortOrder =
    spheres.reduce((max, sphere) => Math.max(max, sphere.sortOrder), -1) + 1

  const { error } = await supabase.from('spheres').insert({
    user_id: user.id,
    name: parsed.data.name,
    color: parsed.data.color,
    xp_per_level: parsed.data.xpPerLevel,
    level_growth_percent: parsed.data.levelGrowthPercent,
    hp_floor: parsed.data.hpFloor,
    sort_order: sortOrder,
  })

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}

export async function updateSphere(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = sphereUpdateSchema.safeParse({
    ...readSphereForm(formData),
    id: formData.get('id'),
  })
  if (!parsed.success) return validationFailed(parsed.error)

  const supabase = await createClient()
  const { error } = await supabase
    .from('spheres')
    .update({
      name: parsed.data.name,
      color: parsed.data.color,
      xp_per_level: parsed.data.xpPerLevel,
      level_growth_percent: parsed.data.levelGrowthPercent,
      hp_floor: parsed.data.hpFloor,
    })
    .eq('id', parsed.data.id)

  if (error) return { status: 'error', message: error.message }

  refresh()
  return { status: 'success' }
}

/**
 * Архивирование, а не удаление: история должна сохраниться (CLAUDE.md, 7).
 * Delete-политики в БД нет вовсе, так что физически удалить и не получится.
 *
 * Вместе со сферой архивируются её активные события — иначе закрытие дня
 * продолжало бы штрафовать за задачи сферы, которой пользователь уже не
 * занимается.
 */
export async function archiveSphere(formData: FormData): Promise<void> {
  const parsed = sphereIdSchema.safeParse({ id: formData.get('id') })
  if (!parsed.success) return

  const supabase = await createClient()
  const now = new Date().toISOString()

  await supabase
    .from('tasks')
    .update({ archived_at: now, is_active: false })
    .eq('sphere_id', parsed.data.id)
    .is('archived_at', null)

  await supabase
    .from('spheres')
    .update({ archived_at: now, is_active: false })
    .eq('id', parsed.data.id)

  refresh()
}

/** Возвращает сферу из архива. События остаются архивными — их поднимает пользователь. */
export async function restoreSphere(formData: FormData): Promise<void> {
  const parsed = sphereIdSchema.safeParse({ id: formData.get('id') })
  if (!parsed.success) return

  const supabase = await createClient()
  await supabase
    .from('spheres')
    .update({ archived_at: null, is_active: true })
    .eq('id', parsed.data.id)

  refresh()
}

/** Меняет сферу местами с соседкой по порядку. */
export async function moveSphere(formData: FormData): Promise<void> {
  const parsed = sphereReorderSchema.safeParse({
    id: formData.get('id'),
    direction: formData.get('direction'),
  })
  if (!parsed.success) return

  const active = (await listSpheres()).filter((sphere) => sphere.archivedAt === null)
  const index = active.findIndex((sphere) => sphere.id === parsed.data.id)
  if (index === -1) return

  const neighbourIndex = parsed.data.direction === 'up' ? index - 1 : index + 1
  if (neighbourIndex < 0 || neighbourIndex >= active.length) return

  const reordered = [...active]
  ;[reordered[index], reordered[neighbourIndex]] = [
    reordered[neighbourIndex],
    reordered[index],
  ]

  // Перенумеровываем весь список, а не меняем два значения местами: sort_order
  // может совпадать у нескольких сфер или идти с дырами после архивирования,
  // и тогда обмен значениями порядок не исправит.
  const supabase = await createClient()
  await Promise.all(
    reordered
      .map((sphere, position) => ({ sphere, position }))
      .filter(({ sphere, position }) => sphere.sortOrder !== position)
      .map(({ sphere, position }) =>
        supabase.from('spheres').update({ sort_order: position }).eq('id', sphere.id),
      ),
  )

  refresh()
}
