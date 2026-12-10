const PATHS: Record<string, string> = {
  tops: 'M17 7L9 11L6 22L11 24L13 18V41H35V18L37 24L42 22L39 11L31 7L24 13Z M24 13V41',
  bottoms: 'M14 6H34L37 42H27L24 17L21 42H11Z M14 11H34',
  dresses: 'M19 6L18 14L11 42H37L30 14L29 6 M18 14H30 M19 6C21 9 27 9 29 6',
  outerwear: 'M17 6L9 10L7 42H41L39 10L31 6L24 16Z M24 16V42 M17 6L20 14 M31 6L28 14',
  shoes: 'M5 30C5 25 7 21 10 21H17L21 26C27 28 35 28 41 31C43.5 32 43.5 36 41 36H8C6 36 5 34 5 30Z M5 32H43',
  bags: 'M10 18H38L36 41H12Z M18 18V14C18 9 30 9 30 14V18',
  accessories: 'M24 10A14 14 0 1 0 24.01 10Z M24 17A7 7 0 1 0 24.01 17Z',
  other: 'M17 8L7 14L6 36H12L13 21V40H35V21L36 36H42L41 14L31 8C29 11 27 12 24 12C21 12 19 11 17 8Z',
}

export const CATEGORY_TINT: Record<string, { bg: string; stroke: string }> = {
  tops: { bg: '#DDE5D8', stroke: '#3E5537' },
  bottoms: { bg: '#D3DCEA', stroke: '#2C3E5C' },
  dresses: { bg: '#F0D8CC', stroke: '#8A3B1E' },
  outerwear: { bg: '#EBE0CC', stroke: '#7A5A2A' },
  shoes: { bg: '#ECECEA', stroke: '#55555A' },
  bags: { bg: '#E9E3D3', stroke: '#6B5B36' },
  accessories: { bg: '#E4E2EE', stroke: '#4A4566' },
  other: { bg: '#E4E2EE', stroke: '#4A4566' },
}

export function GarmentIcon({ category, size = 48, strokeWidth = 1.6 }: { category: string; size?: number; strokeWidth?: number }) {
  const tint = CATEGORY_TINT[category] ?? CATEGORY_TINT.other
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 48 48" fill="none" stroke={tint.stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[category] ?? PATHS.other} />
    </svg>
  )
}
