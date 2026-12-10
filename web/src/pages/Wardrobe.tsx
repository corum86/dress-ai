import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { AskChatGpt } from '../components/AskChatGpt'
import { ItemPhoto } from '../components/ItemPhoto'
import { SearchIcon } from '../components/Icons'
import { useToast } from '../components/Toast'
import { ErrorNote, FilterChips, Loading, PageTitle, Screen, Segmented, StatusBadge } from '../components/ui'
import { wardrobeSuggestions } from '../lib/chatgpt'
import { CATEGORIES } from '../lib/constants'
import { CATEGORY_LABEL } from '../lib/labels'
import { prefetchPhotoUrls } from '../lib/photos'
import { useLiveChanges } from '../lib/realtime'
import { ownerName, useSession } from '../lib/session'
import { type Item, supabase } from '../lib/supabase'

type StatusFilter = 'all' | 'rotation' | 'trial' | 'pending' | 'away'

const STATUS_FILTERS: { value: StatusFilter; label: string; match: (i: Item) => boolean }[] = [
  { value: 'all', label: 'Όλα', match: () => true },
  { value: 'rotation', label: 'Σε χρήση', match: (i) => i.in_rotation },
  { value: 'trial', label: 'Υπό δοκιμή', match: (i) => i.status === 'trial' },
  { value: 'pending', label: 'Εκκρεμότητες', match: (i) => i.status === 'repair' || i.status === 'confirm' },
  { value: 'away', label: 'Εκτός', match: (i) => ['out', 'memento', 'leaving'].includes(i.status) },
]

// Sort by catalogue number (Νο 2 before Νο 10), pieces without one last.
function byCode(a: Item, b: Item) {
  if (!a.catalog_code || !b.catalog_code) return a.catalog_code ? -1 : b.catalog_code ? 1 : a.name.localeCompare(b.name, 'el')
  return a.catalog_code.localeCompare(b.catalog_code, 'el', { numeric: true })
}

export default function Wardrobe() {
  const { members, session, household } = useSession()
  const [items, setItems] = useState<Item[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [owner, setOwner] = useState<string>('all')
  const [category, setCategory] = useState<string>('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [query, setQuery] = useState('')
  const [toast, showToast] = useToast()

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('items').select('*').order('created_at', { ascending: false })
    setError(error ? error.message : null)
    // One request signs every photo, instead of one per card.
    await prefetchPhotoUrls((data ?? []).map((i) => i.photo_path))
    setItems(data ?? [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Pieces ChatGPT (or your partner) adds appear without a refresh.
  useLiveChanges(
    ['items'],
    {
      onChange: (c) => c.eventType === 'INSERT' && showToast(`Νέο κομμάτι: ${String(c.row.name ?? '')}`),
      onSettled: load,
    },
    household?.id,
  )

  // Me first, then the partner
  const people = [...members].sort((a) => (a.user_id === session?.user.id ? -1 : 1))
  const ownerOptions = [...people.map((m) => ({ value: m.user_id, label: m.display_name })), { value: 'all', label: 'Και οι δύο' }]

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const statusMatch = STATUS_FILTERS.find((f) => f.value === status)!.match
    return (items ?? [])
      .filter((i) => {
        if (owner !== 'all' && i.owner_id !== owner && i.owner_id !== null) return false
        if (category !== 'all' && i.category !== category) return false
        if (!statusMatch(i)) return false
        if (!q) return true
        return [i.name, i.catalog_code, i.description, i.material, i.notes, i.section, ...i.colours, ...i.tags].some((v) =>
          v?.toLowerCase().includes(q),
        )
      })
      .sort(byCode)
  }, [items, owner, category, status, query])

  // Only offer categories that have pieces
  const usedCategories = CATEGORIES.filter((c) => (items ?? []).some((i) => i.category === c))

  return (
    <Screen tabs>
      <div className="flex flex-col gap-3.5 px-5 pb-3.5 pt-5">
        <PageTitle action={<AskChatGpt compact suggestions={wardrobeSuggestions()} />}>Γκαρνταρόμπα</PageTitle>
        {people.length > 1 && <Segmented label="Ποιανού τα ρούχα" options={ownerOptions} value={owner} onChange={setOwner} />}
        <div className="relative">
          <label htmlFor="search" className="sr-only">
            Αναζήτηση
          </label>
          <SearchIcon className="absolute left-3.5 top-3 h-5 w-5 text-muted" />
          <input
            id="search"
            type="search"
            placeholder="Όνομα, χρώμα, αριθμός (π.χ. Νο 25)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-11 w-full rounded-xl border border-line bg-white pl-11 pr-3.5 text-[15px] outline-none focus:border-plum"
          />
        </div>
        <FilterChips
          label="Κατηγορία"
          value={category}
          onChange={setCategory}
          options={['all', ...usedCategories].map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))}
        />
        <FilterChips<StatusFilter>
          label="Κατάσταση"
          value={status}
          onChange={setStatus}
          options={STATUS_FILTERS.map(({ value, label }) => ({ value, label }))}
        />
      </div>

      <div className="px-5">
        {error && <ErrorNote>{error}</ErrorNote>}
        {!items && <Loading />}
        {items && items.length === 0 && (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-white p-8 text-center">
            <p className="m-0 font-display text-lg font-semibold">Δεν υπάρχει τίποτα ακόμη</p>
            <p className="m-0 text-sm text-muted">Πρόσθεσε το πρώτο κομμάτι με το κουμπί + παρακάτω.</p>
          </div>
        )}
        {items && items.length > 0 && (
          <p className="m-0 mb-3 text-[13px] text-muted">
            {shown.length === items.length ? `${items.length} κομμάτια` : `${shown.length} από ${items.length} κομμάτια`}
          </p>
        )}
        {items && items.length > 0 && shown.length === 0 && (
          <p className="text-center text-sm text-muted">Κανένα κομμάτι δεν ταιριάζει με τα φίλτρα.</p>
        )}
        <div className="grid grid-cols-2 gap-x-3.5 gap-y-4">
          {shown.map((item) => (
            <Link key={item.id} to={`/items/${item.id}`} className="flex flex-col gap-2 text-ink no-underline">
              <div className="relative">
                <ItemPhoto path={item.photo_path} category={item.category} alt={item.name} className="h-44 rounded-2xl" />
                <span className="absolute left-2.5 top-2.5 rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium">
                  {ownerName(item.owner_id, members)}
                </span>
                {item.catalog_code && (
                  <span className="absolute right-2.5 top-2.5 rounded-full bg-ink/80 px-2 py-1 text-xs font-semibold text-white">
                    {item.catalog_code}
                  </span>
                )}
                {item.status !== 'keep' && <StatusBadge status={item.status} className="absolute bottom-2.5 left-2.5" />}
              </div>
              <div className="flex flex-col gap-0.5 px-0.5">
                <span className="line-clamp-2 text-[15px] font-semibold leading-5">{item.name}</span>
                <span className="text-[13px] leading-[18px] text-muted">{CATEGORY_LABEL[item.category]}</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
      {toast}
    </Screen>
  )
}
