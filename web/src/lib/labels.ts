export const CATEGORY_LABEL: Record<string, string> = {
  all: 'All',
  tops: 'Tops',
  bottoms: 'Bottoms',
  dresses: 'Dresses',
  outerwear: 'Outerwear',
  shoes: 'Shoes',
  bags: 'Bags',
  accessories: 'Accessories',
  other: 'Other',
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export const list = (xs: string[]) => xs.map(cap).join(', ')

export function shortDate(iso: string | null) {
  if (!iso) return null
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}
