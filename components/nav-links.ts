import type { IconName } from '@/components/icons'

export type NavLink = { href: string; label: string; icon: IconName }

/** Меню по смыслу: что делаю каждый день, как идёт, деньги, настройка. */
export const NAV_GROUPS: readonly { title: string; links: readonly NavLink[] }[] = [
  {
    title: 'Каждый день',
    links: [
      { href: '/', label: 'Сегодня', icon: 'today' },
      { href: '/plan', label: 'План', icon: 'plan' },
      { href: '/sport', label: 'Спорт', icon: 'sport' },
    ],
  },
  {
    title: 'Как идёт',
    links: [
      { href: '/overview', label: 'Обзор', icon: 'overview' },
      { href: '/history', label: 'История', icon: 'history' },
      { href: '/review', label: 'Разбор недели', icon: 'review' },
      { href: '/diary', label: 'Дневник', icon: 'diary' },
      { href: '/season', label: 'Сезон', icon: 'season' },
    ],
  },
  {
    title: 'Деньги',
    links: [
      { href: '/finance', label: 'Финансы', icon: 'finance' },
      { href: '/finance/crypto', label: 'Крипта', icon: 'crypto' },
    ],
  },
  {
    title: 'Настройка',
    links: [
      { href: '/tasks', label: 'События', icon: 'tasks' },
      { href: '/spheres', label: 'Сферы', icon: 'spheres' },
      { href: '/settings', label: 'Настройки', icon: 'settings' },
    ],
  },
]

/** Внизу на телефоне — то, что открывают каждый день. Остальное под «Ещё». */
export const TAB_HREFS = ['/', '/plan', '/overview', '/finance'] as const
