/** Арифметика сумм для голосового ввода: «потратил 5 000 с Kaspi» — это изменение, а не новая сумма. */

export type BalanceChange = { amount?: number; change?: number }

export type ResolvedAmount = { ok: true; amount: number } | { ok: false; error: string }

/** Крипта хранится до 8 знаков; округление убирает хвосты вида 0.30000000000000004. */
function round8(value: number): number {
  return Number(value.toFixed(8))
}

export function resolveAmount(previous: number | null, input: BalanceChange): ResolvedAmount {
  const hasAmount = input.amount !== undefined
  const hasChange = input.change !== undefined
  if (hasAmount === hasChange) return { ok: false, error: 'нужно одно из двух: amount (новая сумма) или change (изменение)' }

  if (input.amount !== undefined) return { ok: true, amount: round8(input.amount) }

  if (previous === null) return { ok: false, error: 'сумма ещё ни разу не вносилась, назови её целиком' }
  const next = round8(previous + (input.change ?? 0))
  if (next < 0) return { ok: false, error: `получится минус: сейчас ${previous}` }
  return { ok: true, amount: next }
}

/** Число строкой для поля формы, без экспоненты: 1e-7 → «0.0000001». */
export function amountField(amount: number): string {
  return amount.toFixed(8).replace(/\.?0+$/, '')
}
