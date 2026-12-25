import type { Category } from '../geom/types.ts'

const solid = { fill: 'currentColor', stroke: 'none' }

const ICONS = {
  prev: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  back: <path d="M11 5l-7 7 7 7M4.5 12H20" />,
  play: <path d="M8 5.5v13L18.5 12z" fill="currentColor" />,
  pause: <path d="M8.5 6v12M15.5 6v12" strokeWidth="4" />,
  grid: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" fill="currentColor" strokeWidth="1" />,
  gear: <><circle cx="12" cy="12" r="2.5" /><circle cx="12" cy="12" r="6.5" /><path d="M12 2.500v3M12 18.500v3M2.5 12h3M18.5 12h3M5.3 5.300l2.1 2.100M16.6 16.600l2.1 2.100M18.7 5.300l-2.1 2.100M7.4 16.600l-2.1 2.1" /></>,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  sound: <><path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500z" fill="currentColor" strokeWidth="1.5" /><path d="M15.5 9a4.2 4.2 0 010 6M18 6.500a7.8 7.8 0 010 11" /></>,
  muted: <><path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500z" fill="currentColor" strokeWidth="1.5" /><path d="M16 9.500l5 5M21 9.500l-5 5" /></>,
  again: <><path d="M5 12a7 7 0 107-7H8" /><path d="M11 1.800L7.5 5 11 8.2" /></>,
  front: <><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /><circle cx="12" cy="12" r="2" {...solid} /></>,
  check: <path d="M5 13l4.5 4.500L19 7" strokeWidth="3" />,
  star: <path d="M12 2.300l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.500L2.5 9.200l6.6-.9z" {...solid} />,
  plus: <path d="M12 5v14M5 12h14" strokeWidth="3" />,
  minus: <path d="M5 12h14" strokeWidth="3" />,
  lock: <><path d="M8 11V8a4 4 0 018 0v3" /><path d="M5.5 11h13v9h-13z" fill="currentColor" /></>,
  pictures: <><path d="M3.5 5h17v14h-17z" /><path d="M4 17l5-5.5 3.5 3.5 2.5-2.5 5 4.50" /><path d="M15.5 9v.01" strokeWidth="3" /></>,
  places: <path d="M3.5 9.500L12 4l8.5 5.500zM6 10v8M10 10v8M14 10v8M18 10v8M3.5 20h17" />,
  games: <><path d="M4.5 4.500h15v15h-15z" /><path d="M8.5 8.500v.01M15.5 8.500v.01M12 12v.01M8.5 15.500v.01M15.5 15.500v.01" strokeWidth="3" /></>,
  hand: <path d="M7.5 13V6.200a1.4 1.4 0 012.8 0V11 4.200a1.4 1.4 0 012.8 0V11 5.400a1.4 1.4 0 012.8 0V12 8.400a1.4 1.4 0 012.8 0v6.100c0 4-2.6 6.7-6.2 6.7-2.9 0-4.4-1.3-5.9-3.900l-2.3-4a1.5 1.5 0 012.5-1.600z" />,
  forts: <path d="M4 20V6h3v2.500h3V6h4v2.500h3V6h3v14h-5.500v-4a2.5 2.5 0 00-5 0v4z" />,
  homes: <path d="M3.5 11.500L12 4l8.5 7.500M6 10v10h12V10M10 20v-5.500h4V20" />,
  space: <path d="M12 2.500c3.5 3 4.5 6.5 4.5 9.500v4.500h-9V12c0-3 1-6.5 4.5-9.500zM7.5 12L4 16.500V19l3.5-2.500M16.5 12l3.5 4.500V19l-3.5-2.500M10.5 20v1.500M13.5 20v1.500M12 9.500v.01" />,
  vehicles: <><path d="M2.5 16.500v-4l3-1L8 7h7l3.5 4.5 3 1v4zM11.5 7v4.500M5.5 11.500h13" /><circle cx="7" cy="17" r="2.2" fill="var(--paper)" /><circle cx="17" cy="17" r="2.2" fill="var(--paper)" /></>,
  animals: <path d="M5 4l4 3h6l4-3v9a7 7 0 01-14 0zM9.3 12v.01M14.7 12v.01M10.5 16l1.5 1 1.5-1" />,
  slide: <path d="M5 20V5.500M10 20V5.500M5 9.500h5M5 14.500h5M5 5.500h5c1 7 4 12 11 13" />,
}

export type IconName = keyof typeof ICONS

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className={`icon icon-${name}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  )
}

/** The "play" category is a slide, because "play" is already the video button. */
export const CategoryIcon = ({ category }: { category: Category }) => <Icon name={category === 'play' ? 'slide' : category} />
