/* Minimal inline icon set (no icon-font dependency). */
const base = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
}
export const IconSpark = (p) => (
  <svg {...base} {...p}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2"/></svg>
)
export const IconGauge = (p) => (
  <svg {...base} {...p}><path d="M12 14l4-4" /><path d="M3.34 19a10 10 0 1 1 17.32 0" /><circle cx="12" cy="14" r="1.5" /></svg>
)
export const IconCalendar = (p) => (
  <svg {...base} {...p}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
)
export const IconTrophy = (p) => (
  <svg {...base} {...p}><path d="M6 4h12v4a6 6 0 0 1-12 0V4z" /><path d="M6 6H3v2a3 3 0 0 0 3 3M18 6h3v2a3 3 0 0 1-3 3" /><path d="M12 14v4M8 21h8M10 18h4" /></svg>
)
export const IconHelmet = (p) => (
  <svg {...base} {...p}><path d="M3 13a9 9 0 0 1 18 0v1a2 2 0 0 1-2 2h-7" /><path d="M3 13h11" /><path d="M3 13a9 9 0 0 0 4 6h4" /></svg>
)
export const IconWave = (p) => (
  <svg {...base} {...p}><path d="M3 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0" /><path d="M3 17c2-3 4-3 6 0s4 3 6 0 4-3 6 0" /></svg>
)
export const IconInfo = (p) => (
  <svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 16v-4M12 8h.01" /></svg>
)
export const IconChevron = (p) => (
  <svg {...base} {...p}><path d="M9 6l6 6-6 6" /></svg>
)
export const IconFlag = (p) => (
  <svg {...base} {...p}><path d="M4 21V4M4 4h13l-2 4 2 4H4" /></svg>
)
export const IconBolt = (p) => (
  <svg {...base} {...p}><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" /></svg>
)
