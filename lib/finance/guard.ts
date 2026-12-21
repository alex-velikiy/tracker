/**
 * Защита от случайно вписанных секретов в текстовые поля финансов (название
 * места, пометка, категория). Хранить их там не нужно и опасно: репозиторий
 * публичный, а аккаунты могут взломать. Проверка нарочно грубая и
 * срабатывает на всё, что похоже на номер карты или счёта, адрес кошелька,
 * ключ или сид-фразу.
 */

const WORD_LIKE = /^[a-z]+$/

export function looksLikeSecret(text: string): boolean {
  const compact = text.replace(/[\s.\-_]/g, '')

  // номер карты, счёта, телефона целиком: 12 цифр подряд и больше
  if (/\d{12,}/.test(compact)) return true
  // IBAN: KZ + 2 цифры + ещё 13+ знаков
  if (/^[A-Z]{2}\d{2}[A-Z0-9]{11,}$/i.test(compact)) return true
  // адрес Ethereum и похожих сетей
  if (/0x[0-9a-f]{16,}/i.test(compact)) return true

  for (const token of text.split(/\s+/)) {
    // адреса BTC/TRON/SOL, API-ключи: длинный токен из букв и цифр
    if (token.length >= 25 && /^[A-Za-z0-9+/=_-]+$/.test(token) && /\d/.test(token) && /[A-Za-z]/.test(token)) {
      return true
    }
  }

  // сид-фраза: 8 и больше английских слов в нижнем регистре подряд
  const words = text.trim().split(/\s+/)
  if (words.length >= 8 && words.every((word) => WORD_LIKE.test(word))) return true

  return false
}

export const SECRET_MESSAGE =
  'Похоже на номер карты, адрес кошелька или ключ. Это здесь не храним — только название и сумму'
