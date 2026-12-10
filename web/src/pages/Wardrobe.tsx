import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { AskChatGpt } from '../components/AskChatGpt'
import { ItemPhoto } from '../components/ItemPhoto'
import { SearchIcon } from '../components/Icons'
import { useToast } from '../components/Toast'
import { ErrorNote, FilterChips, Loading, PageTitle, Screen, Segmented } from '../components/ui'
import { wardrobeSuggestions } from '../lib/chatgpt'
import { CATEGORIES } from '../lib/database.types'
import { CATEGORY_LABEL } from '../lib/labels'
import { useLiveChanges } from '../lib/realtime'
import { ownerName, useSession } from '../lib/session'
import { type Item, supabase } from '../lib/supabase'

export default function Wardrobe() {
  const { members, session, household } = useSession()
  const [items, setItems] = useState<Item[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [owner, setOwner] = useState<string>('all')
  const [category, setCategory] = useState<string>('all')
  const [query, setQuery] = useState('')

  const [toast, showToast] = useToast()

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('items').select('*').order('created_at', { ascending: false })
    setError(error ? error.message : null)
    setItems(data ?? [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Pieces ChatGPT (or your partner) adds appear without a refresh.
  useLiveChanges(
    ['items'],
    {
      onChange: (c) => c.eventType === 'INSERT' && showToast(`New piece: ${String(c.row.name ?? '')}`),
      onSettled: load,
    },
    household?.id,
  )

  // Me first, then the partner
  const people = [...members].sort((a) => (a.user_id === session?.user.id ? -1 : 1))
  const ownerOptions = [
    ...people.map((m) => ({ value: m.user_id, label: m.display_name })),
    { value: 'all', label: 'Both' },
  ]

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (items ?? []).filter((i) => {
      if (owner !== 'all' && i.owner_id !== owner && i.owner_id !== null) return false
      if (category !== 'all' && i.category !== category) return false
      if (!q) return true
      return [i.name, i.description, i.material, ...i.colours, ...i.tags].some((v) => v?.toLowerCase().includes(q))
    })
  }, [items, owner, category, query])

  return (
    <Screen tabs>
      <div className="flex flex-col gap-3.5 px-5 pb-3.5 pt-5">
        <PageTitle action={<AskChatGpt compact suggestions={wardrobeSuggestions()} />}>Wardrobe</PageTitle>
        {people.length > 1 && <Segmented label="Whose clothes" options={ownerOptions} value={owner} onChange={setOwner} />}
        <div className="relative">
          <label htmlFor="search" className="sr-only">
            Search your clothes
          </label>
          <SearchIcon className="absolute left-3.5 top-3 h-5 w-5 text-muted" />
          <input
            id="search"
            type="search"
            placeholder="Search by name, colour or tag"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-11 w-full rounded-xl border border-line bg-white pl-11 pr-3.5 text-[15px] outline-none focus:border-plum"
          />
        </div>
        <FilterChips
          label="Category"
          value={category}
          onChange={setCategory}
          options={['all', ...CATEGORIES].map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))}
        />
      </div>

      <div className="px-5">
        {error && <ErrorNote>{error}</ErrorNote>}
        {!items && <Loading />}
        {items && items.length === 0 && (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-white p-8 text-center">
            <p className="m-0 font-display text-lg font-semibold">Nothing here yet</p>
            <p className="m-0 text-sm text-muted">Add your first piece with the + button below.</p>
          </div>
        )}
        {items && items.length > 0 && shown.length === 0 && (
          <p className="text-center text-sm text-muted">No pieces match these filters.</p>
        )}
        <div className="grid grid-cols-2 gap-x-3.5 gap-y-4">
          {shown.map((item) => (
            <Link key={item.id} to={`/items/${item.id}`} className="flex flex-col gap-2 text-ink no-underline">
              <div className="relative">
                <ItemPhoto path={item.photo_path} category={item.category} alt={item.name} className="h-44 rounded-2xl" />
                <span className="absolute left-2.5 top-2.5 rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium">
                  {ownerName(item.owner_id, members)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 px-0.5">
                <span className="text-[15px] font-semibold leading-5">{item.name}</span>
                <span className="text-[13px] leading-[18px] text-muted">
                  {[item.material, item.seasons.join(', ')].filter(Boolean).join(' · ') || CATEGORY_LABEL[item.category]}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
      {toast}
    </Screen>
  )
}

