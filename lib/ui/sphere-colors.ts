import type { CSSProperties } from 'react'

/**
 * Палитра сфер.
 *
 * Эти же цвета становятся цветами серий на графиках истории, поэтому набор
 * подобран не на глаз, а прогнан валидатором палитр: полоса светлоты, порог
 * насыщенности, различимость соседних пар при дальтонизме и при нормальном
 * зрении, контраст к поверхности. Порядок слотов — часть механизма: он
 * определяет, какие пары окажутся соседними.
 *
 * Тёмные значения — отдельные шаги тех же тонов, а не автоматическое
 * осветление: светлый набор на тёмном фоне выпадает из полосы светлоты, а
 * фиолетовый там же проваливается по контрасту.
 */
export type SpherePaletteEntry = {
  /** Хранится в БД и служит идентичностью цвета. */
  light: string
  dark: string
  title: string
}

export const SPHERE_PALETTE: readonly SpherePaletteEntry[] = [
  { light: '#2a78d6', dark: '#3987e5', title: 'синий' },
  { light: '#eb6834', dark: '#d95926', title: 'оранжевый' },
  { light: '#1baf7a', dark: '#199e70', title: 'бирюзовый' },
  { light: '#eda100', dark: '#c98500', title: 'жёлтый' },
  { light: '#e87ba4', dark: '#d55181', title: 'розовый' },
  { light: '#008300', dark: '#008300', title: 'зелёный' },
  { light: '#4a3aa7', dark: '#9085e9', title: 'фиолетовый' },
  { light: '#e34948', dark: '#e66767', title: 'красный' },
]

export const SPHERE_COLORS = SPHERE_PALETTE.map((entry) => entry.light)

const DARK_BY_LIGHT = new Map(
  SPHERE_PALETTE.map((entry) => [entry.light.toLowerCase(), entry.dark]),
)

/**
 * Тёмный вариант цвета. Сферы, заведённые со старой палитрой, отдают свой же
 * цвет — хуже по контрасту, но не ломается; чтобы поправить, достаточно
 * перевыбрать цвет в карточке сферы.
 */
export function darkVariant(light: string): string {
  return DARK_BY_LIGHT.get(light.toLowerCase()) ?? light
}

/** Цвет в БД ограничен CHECK-ом, но перед подстановкой в CSS проверяем ещё раз. */
export function isSafeColor(color: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(color)
}

/**
 * Пара переменных для элемента. Тему выбирает CSS в globals.css, поэтому
 * серверный рендер не зависит от того, какая тема у пользователя.
 */
export function sphereColorVars(color: string): CSSProperties {
  const safe = isSafeColor(color) ? color : '#64748b'

  return {
    '--sphere-light': safe,
    '--sphere-dark': darkVariant(safe),
  } as CSSProperties
}
