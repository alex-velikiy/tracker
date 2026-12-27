/**
 * Защита дневника от случайно вписанных номеров карт и ключей. Мягче, чем в
 * финансах (lib/finance/guard.ts): здесь обычный текст, и «подходы 12 12 10 10
 * 8 8» или две даты подряд — это не номер карты.
 */
export function looksLikeCredential(text: string): boolean {
  // карта: 16 цифр слитно или четвёрками; счёт и подобное — 13 и больше слитно
  if (/\d{13,}/.test(text) || /(?<!\d)\d{4}([ -]\d{4}){3}(?!\d)/.test(text)) return true
  if (/\bKZ\d{2}[ ]?[A-Z0-9 ]{14,}/i.test(text)) return true
  if (/0x[0-9a-f]{16,}/i.test(text)) return true
  return text
    .split(/\s+/)
    .some((token) => token.length >= 25 && /^[A-Za-z0-9+/=_-]+$/.test(token) && /\d/.test(token) && /[A-Za-z]/.test(token))
}
