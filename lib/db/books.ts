import { toBook } from '@/lib/db/mappers'
import { createClient } from '@/lib/supabase/server'
import type { Book } from '@/lib/types/domain'

export async function listBooks(): Promise<Book[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('books')
    .select('*')
    .order('created_at', { ascending: true })

  if (error) throw new Error(`Не удалось загрузить книги: ${error.message}`)

  return data.map(toBook)
}
