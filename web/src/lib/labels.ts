// Greek labels for the values stored in the database (which stay in English).

export const CATEGORY_LABEL: Record<string, string> = {
  all: 'Όλα',
  tops: 'Μπλούζες',
  bottoms: 'Παντελόνια',
  skirts: 'Φούστες',
  dresses: 'Φορέματα',
  sets: 'Σετ',
  outerwear: 'Πανωφόρια',
  shoes: 'Παπούτσια',
  bags: 'Τσάντες',
  jewellery: 'Κοσμήματα',
  belts: 'Ζώνες',
  accessories: 'Αξεσουάρ',
  other: 'Άλλα',
}

export const STATUS_LABEL: Record<string, string> = {
  keep: 'Κρατάμε',
  trial: 'Υπό δοκιμή',
  casual: 'Μόνο casual',
  repair: 'Επισκευή / καθαρισμός',
  out: 'Μαζεμένο προσωρινά',
  memento: 'Ενθύμιο',
  confirm: 'Επιβεβαίωση',
  leaving: 'Προτείνεται να φύγει',
}

/** Badge colours per status (text / background), all readable on white. */
export const STATUS_STYLE: Record<string, string> = {
  keep: 'bg-[#E4F0E8] text-[#23604D]',
  trial: 'bg-[#F6ECDC] text-[#7A5216]',
  casual: 'bg-[#E8ECF4] text-[#34456B]',
  repair: 'bg-[#F6ECDC] text-[#7A5216]',
  out: 'bg-chip text-[#3A3840]',
  memento: 'bg-plum-soft text-plum',
  confirm: 'bg-[#FBEAEA] text-[#8A1F1F]',
  leaving: 'bg-[#FBEAEA] text-[#8A1F1F]',
}

export const SEASON_LABEL: Record<string, string> = {
  spring: 'Άνοιξη',
  summer: 'Καλοκαίρι',
  autumn: 'Φθινόπωρο',
  winter: 'Χειμώνας',
}

export const FORMALITY_LABEL: Record<string, string> = {
  casual: 'Casual',
  'smart-casual': 'Smart casual',
  business: 'Γραφείο',
  formal: 'Επίσημο',
  sport: 'Αθλητικό',
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export const list = (xs: string[], labels?: Record<string, string>) => xs.map((x) => labels?.[x] ?? cap(x)).join(', ')

export function shortDate(iso: string | null) {
  if (!iso) return null
  return new Date(iso).toLocaleDateString('el-GR', { day: 'numeric', month: 'short' })
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

