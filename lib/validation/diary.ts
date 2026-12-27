import { z } from 'zod'

import { looksLikeCredential } from '@/lib/diary/guard'
import { diaryAuthorSchema, isoDateSchema } from '@/lib/types/domain'

export const MAX_DIARY_LENGTH = 4000

export const DIARY_SECRET_MESSAGE = 'Похоже на номер карты, адрес кошелька или ключ. Такое в дневнике не храним'

const body = z
  .string()
  .trim()
  .min(1, 'Напиши хоть пару слов')
  .max(MAX_DIARY_LENGTH, `Не длиннее ${MAX_DIARY_LENGTH} символов`)
  .refine((value) => !looksLikeCredential(value), DIARY_SECRET_MESSAGE)

export const diaryInputSchema = z.object({ date: isoDateSchema, author: diaryAuthorSchema, body })
export const diaryUpdateSchema = z.object({ id: z.uuid(), date: isoDateSchema, body })
export const diaryArchiveSchema = z.object({ id: z.uuid(), archived: z.enum(['true', 'false']) })
