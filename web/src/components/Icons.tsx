type P = { className?: string }
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

export const HangerIcon = ({ className }: P) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={className} {...base}>
    <path d="M10 5.5A2 2 0 1 1 12.6 7.4C12.2 7.6 12 8 12 8.4V9.5 M12 9.5L3.2 16.4C2.4 17 2.8 18 3.7 18H20.3C21.2 18 21.6 17 20.8 16.4Z" />
  </svg>
)
export const LayersIcon = ({ className }: P) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={className} {...base}>
    <path d="M12 3L21 8L12 13L3 8Z M3 12.5L12 17.5L21 12.5 M3 17L12 22L21 17" />
  </svg>
)
export const PlusIcon = ({ className }: P) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={className} {...base} strokeWidth={2}>
    <path d="M12 5V19M5 12H19" />
  </svg>
)
export const PersonIcon = ({ className }: P) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={className} {...base}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21C4 17 8 15 12 15S20 17 20 21" />
  </svg>
)
export const BackIcon = ({ className }: P) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={className} {...base}>
    <path d="M15 5L8 12L15 19" />
  </svg>
)
export const ChevronIcon = ({ className }: P) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={className} {...base}>
    <path d="M9 5L16 12L9 19" />
  </svg>
)
export const SearchIcon = ({ className }: P) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={className} {...base}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20L16 16" />
  </svg>
)
export const SparkleIcon = ({ className }: P) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M12 3L13.8 10.2L21 12L13.8 13.8L12 21L10.2 13.8L3 12L10.2 10.2Z" />
  </svg>
)
export const HeartIcon = ({ className, filled }: P & { filled?: boolean }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={className} {...base} fill={filled ? 'currentColor' : 'none'} strokeWidth={1.6}>
    <path d="M12 20S5 15.6 5 10A4 4 0 0 1 12 7.4A4 4 0 0 1 19 10C19 15.6 12 20 12 20Z" />
  </svg>
)
export const CameraIcon = ({ className }: P) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={className} {...base}>
    <path d="M4 8H7.5L9 5.5H15L16.5 8H20V19H4Z" />
    <circle cx="12" cy="13" r="3.2" />
  </svg>
)
export const CalendarIcon = ({ className }: P) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={className} {...base}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
    <path d="M3.5 10H20.5 M8 3V7 M16 3V7" />
  </svg>
)
