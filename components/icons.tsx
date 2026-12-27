import type { ReactNode } from 'react'

/** Свои значки одной толщины линии. Библиотека ради двух десятков штук не нужна. */
const PATHS = {
  today: <path d="M4 12.5 9.5 18 20 6.5" />,
  plan: <path d="M5 4v16M5 5h12l-2.5 3.5L17 12H5" />,
  sport: <path d="M3 9.5v5M6.5 7v10M17.5 7v10M21 9.5v5M6.5 12h11" />,
  review: <path d="M20 12a8 8 0 1 1-2.5-5.8M20 3.5V8h-4.5M12 8v4.5l3 1.8" />,
  diary: <path d="M6.500 4H18a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6.500A1.500 1.500 0 0 1 5 18.500v-13A1.500 1.500 0 0 1 6.500 4ZM8.500 4v16M12 8.500h4M12 12h4" />,
  overview: <path d="M4 19h16M5 15l4.5-5 3.5 3L19 6.5M15.5 6H19.5v4" />,
  finance: <path d="M4 7.5h14a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7.5Zm0 0A2.5 2.5 0 0 1 6.5 5H16M16 13.2h.1" />,
  crypto: <path d="m12 3 7.5 4.5v9L12 21l-7.5-4.5v-9L12 3Zm0 0v18M4.5 7.5 12 12l7.5-4.5" />,
  spheres: <path d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM7 12.5a4 4 0 1 0 4 5M17 12.5a4 4 0 1 1-4 5" />,
  tasks: <path d="M9.5 6H20M9.5 12H20M9.5 18H20M4 6l1 1 2-2.2M4 12l1 1 2-2.2M4 18l1 1 2-2.2" />,
  history: <path d="M4 5h4v4H4zM10 5h4v4h-4zM16 5h4v4h-4zM4 11h4v4H4zM10 11h4v4h-4zM4 17h4v3H4zM10 17h4v3h-4zM16 11h4v4h-4z" />,
  season: <path d="M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4c0 3 1.2 4.5 3.3 4.8M17 6h3c0 3-1.2 4.5-3.3 4.8M12 14v3M8.5 20h7M12 17c-2 0-3 1.2-3 3M12 17c2 0 3 1.2 3 3" />,
  settings: <path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4ZM9 14.8a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4Z" />,
  more: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth={3} />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="M5 12.5 10 17.5 19.5 7" />,
  flame: <path d="M12 3c.6 3-3.8 5-4.6 9.200A5 5 0 0 0 12.200 20 5 5 0 0 0 17 15c0-2.200-1.200-3.400-1.800-5-.8.8-1.200 1.400-1.500 2.400C13 9.500 14 6 12 3Z" />,
  arrow: <path d="M9 6l6 6-6 6" />,
  undo: <path d="M8 6 4 10l4 4M4 10h10a5 5 0 0 1 0 10h-3" />,
  exit: <path d="M14 5H6v14h8M10.500 12H20M17 8.500l3.500 3.500-3.500 3.500" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof PATHS

export function Icon({ name, className = 'size-5' }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[name]}
    </svg>
  )
}
