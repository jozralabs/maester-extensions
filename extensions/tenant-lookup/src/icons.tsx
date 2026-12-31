import type { ReactNode } from 'react'

// Small line icons, drawn on a 24 x 24 grid.
const PATHS = {
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  bang: <path d="M12 4v10M12 19.5v.01" />,
  xmark: <path d="M6 6l12 12M18 6L6 18" />,
  info: <path d="M12 11v8M12 5.5v.01" />,
  question: <path d="M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.2-1.5 2.3M12 19.5v.01" />,
  copy: <path d="M9 9h10v11H9zM15 9V4H5v11h4" />,
  open: <path d="M8 16L18 6M9 6h9v9" />,
  search: <path d="M20 20l-4.5-4.5M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0z" />,
  download: <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />,
  plus: <path d="M12 5v14M5 12h14" />,
  warning: <path d="M12 4L2.5 20h19zM12 10v4.5M12 17.5v.01" />,
  chevron: <path d="M9 5l7 7-7 7" />,
  key: <path d="M12 12h9M18 12v4M15 12v3M12 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z" />,
  sync: <path d="M4 11a8 8 0 0 1 14-4.5L20 9M20 4v5h-5M20 13a8 8 0 0 1-14 4.5L4 15M4 20v-5h5" />,
  badge: <path d="M12 3l7.5 3v5.5c0 4.5-3 8-7.5 9.5-4.5-1.5-7.5-5-7.5-9.5V6zM8.5 12l2.5 2.5 4.5-4.5" />,
  card: <path d="M3 6h18v12H3zM7 14h4M15 11.5v.01" />,
  mail: <path d="M3 6h18v12H3zM3.5 6.5L12 13l8.5-6.5" />,
  server: <path d="M4 5h16v6H4zM4 13h16v6H4zM8 8v.01M8 16v.01" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof PATHS

export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {PATHS[name]}
  </svg>
)
