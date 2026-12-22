import { z } from 'zod'

import { normalizeAsset } from '@/lib/finance/assets'
import { looksLikeSecret, SECRET_MESSAGE } from '@/lib/finance/guard'
import {
  financeAccountKindSchema,
  type FinanceAccountKind,
} from '@/lib/types/domain'

/**
 * Формы раздела «Финансы». Текстовые поля короткие и не пропускают то, что
 * похоже на номер карты, адрес кошелька или ключ (lib/finance/guard.ts),
 * — то же правило стоит CHECK-ом в базе.
 */

/** Сумма из формы: «1 250 000», «0,05», «1234.5». Пустая строка — не задано. */
export function parseAmount(value: unknown): number | undefined | 'invalid' {
  if (value === null || value === undefined) return undefined
  if (typeof value !== 'string') return 'invalid'
  const cleaned = value.replace(/[\s\u00a0\u202f']/g, '').replace(',', '.')
  if (cleaned === '') return undefined
  if (!/^\d*\.?\d+$/.test(cleaned)) return 'invalid'
  const parsed = Number(cleaned)
  return Number.isFinite(parsed) ? parsed : 'invalid'
}

function toAmount(value: unknown): unknown {
  const parsed = parseAmount(value)
  return parsed === 'invalid' ? Number.NaN : parsed
}

const optionalPrice = z.preprocess(
  toAmount,
  z
    .number()
    .refine((value) => Number.isFinite(value), 'Нужно число, например 0,0005')
    .refine((value) => value > 0 && value < 10_000_000, 'Цена от 0 до 10 000 000 $')
    .optional(),
)

const optionalApr = z.preprocess(
  toAmount,
  z
    .number()
    .refine((value) => Number.isFinite(value), 'Нужно число, например 14 или 7,5')
    .refine((value) => value >= 0 && value <= 1000, 'Процент от 0 до 1000')
    .optional(),
)

const safeText = (max: number, emptyMessage: string) =>
  z
    .string()
    .trim()
    .min(1, emptyMessage)
    .max(max, `Не длиннее ${max} символов`)
    .refine((value) => !looksLikeSecret(value), SECRET_MESSAGE)

const optionalLabel = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z
    .string()
    .trim()
    .max(40, 'Не длиннее 40 символов')
    .refine((value) => !looksLikeSecret(value), SECRET_MESSAGE)
    .optional(),
)

export const assetField = z
  .string()
  .transform(normalizeAsset)
  .pipe(z.string().regex(/^[A-Z0-9]{2,10}$/, 'Тикер латиницей: KZT, USD, USDT, ETH'))

const checkbox = z.preprocess((value) => value === 'on' || value === 'true', z.boolean())

export const accountInputSchema = z.object({
  name: safeText(40, 'Введите название'),
  kind: financeAccountKindSchema,
})

export const accountUpdateSchema = accountInputSchema.extend({ id: z.uuid() })

export const holdingInputSchema = z.object({
  accountId: z.uuid(),
  asset: assetField,
  label: optionalLabel,
  inWork: checkbox,
  manualPriceUsd: optionalPrice,
  apr: optionalApr,
})

export const holdingUpdateSchema = holdingInputSchema.omit({ accountId: true }).extend({ id: z.uuid() })

export const archiveSchema = z.object({ id: z.uuid() })

/** Валюты для обычных денег: выбираются из списка, крипта сюда не попадает. */
export const MONEY_CURRENCIES = ['KZT', 'USD', 'EUR', 'RUB', 'CNY', 'TRY', 'AED', 'KGS', 'UZS', 'GBP'] as const

export const ACCOUNT_KIND_LABELS: Record<FinanceAccountKind, string> = {
  bank: 'Банк',
  cash: 'Наличные',
  deposit: 'Депозит',
  exchange: 'Биржа',
  wallet: 'Кошелёк',
  lent: 'Мне должны',
  debt: 'Я должен',
  other: 'Другое',
}

/** Какие виды мест предлагать на странице денег и на странице крипты. */
export const MONEY_KIND_ORDER: readonly FinanceAccountKind[] = ['bank', 'cash', 'deposit', 'lent', 'debt', 'other']
export const CRYPTO_KIND_ORDER: readonly FinanceAccountKind[] = ['exchange', 'wallet']
