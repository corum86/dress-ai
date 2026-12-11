// Tokenized fuzzy search. Kept identical in web/src/lib/ and supabase/functions/_shared/ (no imports, so it runs in
// both the browser and Deno).
//
// The query is split into words and every word must match some word of the piece (AND). A word matches, best first:
// exactly, as the start of a word ("παντ" → "παντελόνι"), inside a word (3+ letters), or with typos (1 for 4-6 letters,
// 2 for 7+; a swap of two neighbouring letters counts as one). Case, accents, diaeresis and final ς are ignored.
// Numbers only match exactly, so "25" finds Νο 25 and not Νο 125. Catalogue codes also match without the space
// and in Latin letters: "νο25", "no 25", "p1" (Π1).

/** Lowercase, no accents or diaeresis (φόρεμα → φορεμα, Ϊ → ι, é → e), final ς as σ. */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('el').replace(/ς/g, 'σ')

export const tokenize = (s: string) => fold(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean)

export type SearchField = {
  value: string | readonly string[] | null | undefined
  /** How much a match here counts, default 1 (e.g. name 3, colours 2, notes 1). */
  weight?: number
  /** A catalogue code ("Νο 25", "ΠΚ3"): also indexed squashed, in Latin letters and by its number. */
  code?: boolean
}

type Token = { text: string; weight: number }
export type SearchIndex = readonly Token[]

// Greek letters typed with the Latin key that looks or sounds the same, for codes ("no 25", "p1", "pk3").
const LATIN: Record<string, string> = {
  α: 'a', β: 'b', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'h', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x',
  ο: 'o', π: 'p', ρ: 'r', σ: 's', τ: 't', υ: 'y', φ: 'f', χ: 'x', ψ: 'ps', ω: 'o',
}
const latin = (s: string) => [...s].map((c) => LATIN[c] ?? c).join('')

const isNumber = (s: string) => /^\p{N}+$/u.test(s)

/** Build once per piece; reuse across keystrokes. */
export function searchIndex(fields: readonly SearchField[]): SearchIndex {
  const tokens: Token[] = []
  const add = (text: string, weight: number) => {
    if (text && !tokens.some((t) => t.text === text && t.weight >= weight)) tokens.push({ text, weight })
  }
  for (const { value, weight = 1, code } of fields) {
    for (const v of typeof value === 'string' ? [value] : (value ?? [])) {
      for (const t of tokenize(v)) add(t, weight)
      if (code) {
        const squashed = fold(v).replace(/[^\p{L}\p{N}]/gu, '')
        add(squashed, weight)
        add(latin(squashed), weight)
        for (const n of squashed.match(/\p{N}+/gu) ?? []) add(n, weight)
      }
    }
  }
  return tokens
}

/** Optimal string alignment distance, or max + 1 as soon as it must exceed max. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev2: number[] = []
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2] + 1)
      row.push(d)
      if (d < best) best = d
    }
    if (best > max) return max + 1
    prev2 = prev
    prev = row
  }
  return prev[b.length]
}

const typosAllowed = (n: number) => (n < 4 ? 0 : n < 7 ? 1 : 2)

/** How well one query word matches one indexed word, 0 (not at all) to 1 (exactly). */
function quality(q: string, t: string): number {
  if (t === q) return 1
  if (isNumber(q)) return 0
  if (t.startsWith(q)) return 0.85
  if (/\p{N}/u.test(q)) return 0 // codes ("νο25", "π1"): no typos, "νο25" is not "νο125"
  if (q.length >= 3 && t.includes(q)) return 0.6
  const max = typosAllowed(q.length)
  if (!max) return 0
  const whole = distance(q, t, max)
  if (whole <= max) return 0.7 - 0.2 * (whole - 1)
  // Typo in a half-typed word: "πανρελ" → "παντελόνι"
  if (t.length > q.length) {
    const start = distance(q, t.slice(0, q.length), max)
    if (start <= max) return 0.5 - 0.2 * (start - 1)
  }
  return 0
}

/** Query words, folded. Pass these to matchScore when scoring many pieces against one query. */
export const queryTokens = (query: string) => [...new Set(tokenize(query))]

/** 0 if some query word matches nothing; otherwise higher is better. An empty query matches everything with 0. */
export function matchScore(index: SearchIndex, query: string | readonly string[]): number {
  const words = typeof query === 'string' ? queryTokens(query) : query
  let total = 0
  for (const q of words) {
    let best = 0
    for (const t of index) {
      const s = quality(q, t.text) * t.weight
      if (s > best) best = s
    }
    if (!best) return 0
    total += best
  }
  return total
}

/**
 * Pieces that match every query word, best match first (ties keep their order). An empty query returns all of them.
 * For a list searched on every keystroke, build the indexes once with searchIndex and use matchScore instead.
 */
export function fuzzySearch<T>(items: readonly T[], query: string, fields: (item: T) => readonly SearchField[]): T[] {
  const words = queryTokens(query)
  if (!words.length) return [...items]
  return items
    .map((item, i) => ({ item, i, score: matchScore(searchIndex(fields(item)), words) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((r) => r.item)
}
