import type { ReactNode } from 'react'

const paths = {
  home: <><path d="M3.5 11 12 4l8.5 7" /><path d="M5.5 9.5V20h13V9.5" /><path d="M10 20v-5.5h4V20" /></>,
  transfer: <><path d="M4 8h15l-3.5-3.5" /><path d="M20 16H5l3.5 3.5" /></>,
  target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r=".8" fill="currentColor" /></>,
  chart: <><path d="M4 20h16" /><path d="M7 16v-4" /><path d="M12 16V5" /><path d="M17 16V9" /></>,
  settings: <><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.6" /><circle cx="8" cy="17" r="2.6" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  bell: <><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z" /><path d="M10 20.5h4" /></>,
  wallet: <><path d="M18 8V5.5H6A2.5 2.5 0 0 0 6 10.5h14V19H6.5A3 3 0 0 1 3.5 16V8" /><path d="M16 14.8h.01" strokeWidth="2.6" /></>,
  up: <path d="M7 17 17 7M9 7h8v8" />,
  down: <path d="M7 7l10 10M17 9v8H9" />,
  plus: <path d="M12 5v14M5 12h14" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1" /></>,
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" />,
  chevron: <path d="m6 9.5 6 6 6-6" />,
  rocket: <><path d="M9.5 14.5c0-6 3.5-10 10.5-10.5-.5 7-4.5 10.5-10.5 10.5Z" /><path d="m9.5 14.5-3-3L9 8.5h2.5M9.5 14.5l3 3 3-2.5v-2.5" /><path d="M7 15c-2 .5-2.5 2.5-3 5 2.5-.5 4.5-1 5-3" /><circle cx="15" cy="9" r="1.3" /></>,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof paths

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

export default Icon
