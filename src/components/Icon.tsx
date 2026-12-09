import type { CSSProperties, ReactNode } from 'react'

/**
 * Life's own icon set: 24px grid, rounded 1.8px strokes, slightly chunky so it feels hand-inked.
 * Emoji are reserved for things the *user* picks (habit icons, note icons, collections).
 */
const P = {
  home: <><path d="M4 11.5 12 4.5l8 7" /><path d="M6 10v9.5h12V10" /><path d="M10 19.5v-5h4v5" /></>,
  calendar: <><rect x="3.8" y="5.2" width="16.4" height="15" rx="3.2" /><path d="M3.8 10.2h16.4M8.2 3.4v3.6M15.8 3.4v3.6" /></>,
  bell: <><path d="M6 16.5h12l-1.6-2.2V10.5a4.4 4.4 0 0 0-8.8 0v3.8z" /><path d="M10 19.5a2 2 0 0 0 4 0" /></>,
  tasks: <><rect x="4" y="4" width="16" height="16" rx="4.5" /><path d="m8.4 12.2 2.6 2.6 4.8-5.2" /></>,
  repeat: <><path d="M5 11V9.6A3.6 3.6 0 0 1 8.6 6H18" /><path d="m15.4 3.4 2.6 2.6-2.6 2.6" /><path d="M19 13v1.4a3.6 3.6 0 0 1-3.6 3.6H6" /><path d="m8.6 15.4-2.6 2.6 2.6 2.6" /></>,
  target: <><circle cx="12" cy="12" r="8.4" /><circle cx="12" cy="12" r="4.6" /><circle cx="12" cy="12" r="0.9" fill="currentColor" /></>,
  wallet: <><path d="M4 8.6A3.6 3.6 0 0 1 7.6 5H17v3.4" /><rect x="4" y="8.4" width="16" height="11" rx="3.2" /><circle cx="16.2" cy="13.9" r="0.9" fill="currentColor" /></>,
  meals: <><path d="M6.2 3.8v4.7a2.5 2.5 0 0 0 5 0V3.8M8.7 11v9.2" /><path d="M17.6 20.2V3.8s-3.2 1.9-3.2 7.1c0 1.3.9 2.1 2.1 2.1h1.1" /></>,
  fitness: <><path d="M7 7.4v9.2M4.4 9.6v4.8M17 7.4v9.2M19.6 9.6v4.8M7 12h10" /></>,
  journal: <><path d="M5.2 5.6A2.6 2.6 0 0 1 7.8 3h11v14.6h-11a2.6 2.6 0 0 0-2.6 2.6z" /><path d="M5.2 20.2A2.6 2.6 0 0 0 7.8 21h11v-3.4M9.4 7.6h5.4" /></>,
  note: <><path d="M6 3.6h8.4L19 8.2v12.2H6z" /><path d="M14 3.8V8.4h4.8M9.2 12.6h6M9.2 16.2h6" /></>,
  layers: <><path d="m12 3.8-8.4 4.6L12 13l8.4-4.6z" /><path d="m3.6 12.2 8.4 4.6 8.4-4.6M3.6 15.8l8.4 4.6 8.4-4.6" /></>,
  sliders: <><path d="M4 7h8.4M17.6 7H20M4 17h2.4M11.6 17H20" /><circle cx="15" cy="7" r="2.4" /><circle cx="9" cy="17" r="2.4" /></>,
  search: <><circle cx="10.8" cy="10.8" r="6.4" /><path d="m15.6 15.6 4.4 4.4" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  x: <path d="m6.2 6.2 11.6 11.6M17.8 6.2 6.2 17.8" />,
  check: <path d="m5.2 12.6 4.4 4.4 9.2-9.6" />,
  chevL: <path d="m14.6 5.6-6.4 6.4 6.4 6.4" />,
  chevR: <path d="m9.4 5.6 6.4 6.4-6.4 6.4" />,
  drop: <path d="M12 3.6s6 6 6 10.4a6 6 0 0 1-12 0c0-4.4 6-10.4 6-10.4z" />,
  heart: <path d="M12 20s-7.6-4.6-7.6-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.6 2.6C19.6 15.4 12 20 12 20z" />,
  clock: <><circle cx="12" cy="12" r="8.4" /><path d="M12 7.4V12l3.2 2" /></>,
  bolt: <path d="M13.2 3.2 6 13.6h5l-.8 7.2L18 10.2h-5z" />,
  moon: <path d="M19.6 14.6A8 8 0 0 1 9.4 4.4a8 8 0 1 0 10.2 10.2z" />,
  sun: <><circle cx="12" cy="12" r="3.6" /><path d="M12 3.2v2M12 18.8v2M3.2 12h2M18.8 12h2M5.8 5.8l1.4 1.4M16.8 16.8l1.4 1.4M5.8 18.2l1.4-1.4M16.8 7.2l1.4-1.4" /></>,
  cart: <><path d="M3.4 4.6h2.3l2 10h9.7l2-7.6H6.6" /><circle cx="9.6" cy="19" r="1.3" /><circle cx="16.6" cy="19" r="1.3" /></>,
  pin: <><path d="M9 4h6l-1 5 3 3.2H7L10 9z" /><path d="M12 12.2V20" /></>,
  flame: <path d="M12 3.4c1 3.6 5.2 5 5.2 10a5.2 5.2 0 0 1-10.4 0c0-2.1 1-3.4 2.2-4.4.3 1.3 1 2 2 2.1-.2-3 .3-5.2 1-7.7z" />,
  sprout: <><path d="M12 20.6v-8" /><path d="M12 13c0-4.2-3.1-6.2-7.2-6.2 0 4.1 2.6 6.7 7.2 6.2z" /><path d="M12 11.2c0-3.2 2-5.2 6.2-5.2 0 3.6-2.1 5.6-6.2 5.2z" /></>,
  trend: <><path d="m4 17 5-5.2 4 3 7-8" /><path d="M15 7h5v5" /></>,
  pencil: <><path d="m4.4 19.6 1-4.2L16.2 4.6a2.2 2.2 0 0 1 3.2 3.2L8.6 18.6z" /><path d="m14.2 6.6 3.2 3.2" /></>,
  trash: <><path d="M5 7h14M9.4 7V4.8h5.2V7M7 7l.9 12.4h8.2L17 7" /></>,
  download: <><path d="M12 4v11M7.6 11 12 15.4l4.4-4.4M5 20h14" /></>,
  upload: <><path d="M12 15.4V4.2M7.6 8.4 12 4l4.4 4.4M5 20h14" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  folder: <path d="M3.6 7.4a2 2 0 0 1 2-2h3.7l2 2.2h7.1a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2H5.6a2 2 0 0 1-2-2z" />,
  monitor: <><rect x="3.4" y="4.4" width="17.2" height="11.6" rx="2.2" /><path d="M9 20h6M12 16v4" /></>,
  sync: <><path d="M19.4 9.6A7.6 7.6 0 0 0 5.8 7.4L4.4 9" /><path d="M4.4 4.8V9h4.2" /><path d="M4.6 14.4a7.6 7.6 0 0 0 13.6 2.2l1.4-1.6" /><path d="M19.6 19.2V15h-4.2" /></>,
  sparkle: <path d="m12 3 1.9 5.3L19.2 10l-5.3 1.8L12 17.2l-1.9-5.4L4.8 10l5.3-1.7z" />,
  pinmap: <><path d="M12 20.8s6-5.4 6-10.2a6 6 0 0 0-12 0c0 4.8 6 10.2 6 10.2z" /><circle cx="12" cy="10.6" r="2.1" /></>,
  link: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
  copy: <><rect x="8.4" y="8.4" width="11.2" height="11.2" rx="2.6" /><path d="M15.6 8.4V6.2a2.6 2.6 0 0 0-2.6-2.6H6.2a2.6 2.6 0 0 0-2.6 2.6V13a2.6 2.6 0 0 0 2.6 2.6h2.2" /></>,
  more: <><circle cx="6" cy="12" r="1.2" fill="currentColor" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /><circle cx="18" cy="12" r="1.2" fill="currentColor" /></>,
  scale: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M8.2 9.4a5.2 5.2 0 0 1 7.6 0M12 9.6l1.6 2" /></>,
} satisfies Record<string, ReactNode>
export type IconName = keyof typeof P

export function Icon({ name, size = 18, className, style }: { name: IconName; size?: number; className?: string; style?: CSSProperties }) {
  return (
    <svg className={className} style={style} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {P[name]}
    </svg>
  )
}

/** Soft coloured tile holding an icon — the visual "label" for each part of Life. */
export function IconTile({ name, size = 16, color, round }: { name: IconName; size?: number; color?: string; round?: boolean }) {
  return (
    <span className={round ? 'icon-tile round' : 'icon-tile'} style={color ? ({ '--mod': color } as CSSProperties) : undefined}>
      <Icon name={name} size={size} />
    </span>
  )
}

/* ---- Mood faces and energy bars (used instead of emoji ratings) -------------------------- */
const MOUTH = ['M8.2 16.4q3.8-3 7.6 0', 'M8.6 15.8q3.4-1.8 6.8 0', 'M8.8 15.4h6.4', 'M8.6 14.6q3.4 2 6.8 0', 'M8 14q4 4.2 8 0']
export function MoodFace({ level, size = 28 }: { level: number; size?: number }) {
  const l = Math.max(1, Math.min(5, level)) - 1
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <circle cx="9" cy="10" r="0.6" fill="currentColor" />
      <circle cx="15" cy="10" r="0.6" fill="currentColor" />
      <path d={MOUTH[l]} />
    </svg>
  )
}
export function EnergyBars({ level, size = 28 }: { level: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={`M${4.5 + i * 3.8} 19.5V${17 - i * 2.6}`} strokeWidth={i < level ? 2.8 : 1.6} opacity={i < level ? 1 : 0.35} />
      ))}
    </svg>
  )
}

/* ---- Spot illustrations for empty states ------------------------------------------------- */
const SPOTS = {
  sun: (
    <>
      <circle cx="60" cy="52" r="20" className="spot-fill" />
      <circle cx="60" cy="52" r="12" />
      <path d="M60 24v6M60 74v6M32 52h6M82 52h6M40 32l4 4M76 68l4 4M40 72l4-4M76 36l4-4" />
      <path d="M26 92c10-5 20-5 30 0s20 5 38 0" />
    </>
  ),
  sprout: (
    <>
      <ellipse cx="60" cy="88" rx="30" ry="6" className="spot-fill" />
      <path d="M60 88V54" />
      <path d="M60 58c0-14-10-22-26-22 0 14 9 24 26 22z" className="spot-fill" />
      <path d="M60 52c0-11 8-18 24-18 0 12-8 20-24 18z" />
      <path d="M60 58c0-14-10-22-26-22 0 14 9 24 26 22z" />
    </>
  ),
  check: (
    <>
      <rect x="30" y="26" width="60" height="62" rx="12" className="spot-fill" />
      <rect x="30" y="26" width="60" height="62" rx="12" />
      <path d="m46 58 10 10 20-22" />
      <path d="M44 16v10M76 16v10" />
    </>
  ),
  plate: (
    <>
      <circle cx="60" cy="58" r="30" className="spot-fill" />
      <circle cx="60" cy="58" r="30" />
      <circle cx="60" cy="58" r="18" />
      <path d="M16 36v22a5 5 0 0 0 10 0V36M21 62v22M104 84V36s-8 5-8 20c0 5 3 8 8 8" />
    </>
  ),
  jar: (
    <>
      <rect x="34" y="34" width="52" height="56" rx="14" className="spot-fill" />
      <rect x="34" y="34" width="52" height="56" rx="14" />
      <path d="M40 24h40M44 24v10M76 24v10" />
      <circle cx="52" cy="76" r="6" />
      <circle cx="68" cy="78" r="6" />
      <circle cx="60" cy="66" r="6" />
    </>
  ),
  box: (
    <>
      <path d="M24 46 60 30l36 16v38L60 100 24 84z" className="spot-fill" />
      <path d="M24 46 60 62l36-16M60 62v38M24 46 60 30l36 16v38L60 100 24 84z" />
      <path d="M42 38l36 16" />
    </>
  ),
  bell: (
    <>
      <path d="M32 78h56l-6-9V52a22 22 0 0 0-44 0v17z" className="spot-fill" />
      <path d="M32 78h56l-6-9V52a22 22 0 0 0-44 0v17z" />
      <path d="M52 88a8 8 0 0 0 16 0M60 24v6" />
      <path d="M96 40c4 4 4 10 0 14M24 40c-4 4-4 10 0 14" />
    </>
  ),
  page: (
    <>
      <path d="M32 24h40l18 18v52H32z" className="spot-fill" />
      <path d="M32 24h40l18 18v52H32zM72 24v18h18M44 62h32M44 74h32M44 86h20" />
    </>
  ),
  dumbbell: (
    <>
      <rect x="22" y="40" width="14" height="38" rx="5" className="spot-fill" />
      <rect x="84" y="40" width="14" height="38" rx="5" className="spot-fill" />
      <path d="M36 59h48M22 48v22a5 5 0 0 0 14 0V48a5 5 0 0 0-14 0zM84 48v22a5 5 0 0 0 14 0V48a5 5 0 0 0-14 0z" />
      <path d="M12 52v14M108 52v14" />
    </>
  ),
} satisfies Record<string, ReactNode>

export type SpotName = keyof typeof SPOTS
export function Spot({ name, size = 112 }: { name: SpotName; size?: number }) {
  return (
    <svg className="spot" width={size} height={size * 0.93} viewBox="0 0 120 112" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {SPOTS[name]}
    </svg>
  )
}

/** Life's mark: an "L" drawn like a bullet-journal entry, ending in a bullet dot. */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="10" fill="var(--accent)" />
      <path d="M11.5 7.5v14.2a3.3 3.3 0 0 0 3.3 3.3H21" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="23.2" cy="10.2" r="2.3" fill="#fff" />
    </svg>
  )
}
