import { type FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ItemPhoto } from '../components/ItemPhoto'
import { ChevronIcon } from '../components/Icons'
import { ChatGptBadge, ErrorNote, Field, Loading, PrimaryButton, Screen, StatusBadge, TopBar } from '../components/ui'
import { CATEGORY_LABEL } from '../lib/labels'
import { prefetchPhotoUrls } from '../lib/photos'
import { ownerName, useSession } from '../lib/session'
import { type Item, supabase } from '../lib/supabase'

// Opened from links in ChatGPT's replies: /look?items=<id>,<id>&title=...
// Shows a suggested combination and saves it as an outfit with one tap.
export default function Look() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { household, members } = useSession()
  const ids = (params.get('items') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  const idKey = ids.join(',')
  const [items, setItems] = useState<Item[] | null>(null)
  const [name, setName] = useState(params.get('title') ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const wanted = idKey.split(',').filter(Boolean)
    if (!wanted.length) return setItems([])
    supabase
      .from('items')
      .select('*')
      .in('id', wanted)
      .then(async ({ data, error }) => {
        if (error) setError(error.message)
        await prefetchPhotoUrls((data ?? []).map((i) => i.photo_path))
        // Keep ChatGPT's order
        setItems(wanted.map((id) => (data ?? []).find((i) => i.id === id)).filter((i): i is Item => !!i))
      })
  }, [idKey])

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!household || !items?.length) return
    setBusy(true)
    setError(null)
    const owners = new Set(items.map((i) => i.owner_id).filter(Boolean))
    const { data: outfit, error } = await supabase
      .from('outfits')
      .insert({
        household_id: household.id,
        name: name.trim(),
        kind: owners.size > 1 ? 'couple_set' : 'personal',
        created_by: 'chatgpt',
      })
      .select('id')
      .single()
    if (error) {
      setError(error.message)
      setBusy(false)
      return
    }
    const { error: linkError } = await supabase
      .from('outfit_items')
      .insert(items.map((i, position) => ({ outfit_id: outfit.id, item_id: i.id, position })))
    if (linkError) {
      setError(linkError.message)
      setBusy(false)
      return
    }
    navigate(`/outfits/${outfit.id}`, { replace: true })
  }

  if (!items) return <Loading />
  const missing = ids.length - items.length

  return (
    <Screen>
      <TopBar title="Πρόταση" back="/outfits" />
      <form onSubmit={save} className="flex flex-col gap-5 px-5 md:max-w-3xl">
        <div className="flex items-center gap-2">
          <ChatGptBadge>Πρόταση του ChatGPT</ChatGptBadge>
          <span className="text-[13px] text-muted">{items.length} κομμάτια</span>
        </div>

        {items.length > 0 && (
          <div aria-hidden="true" className="grid grid-cols-2 gap-2.5">
            {items.slice(0, 4).map((p) => (
              <ItemPhoto key={p.id} path={p.photo_path} category={p.category} alt="" className="h-38 rounded-2xl md:h-56" iconSize={88} />
            ))}
          </div>
        )}

        <div className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-[var(--shadow-card)]">
          {items.map((p) => (
            <Link
              key={p.id}
              to={`/items/${p.id}`}
              className="flex h-17 items-center gap-3 border-b border-[#EFECE8] pl-3 pr-4 text-ink no-underline last:border-b-0"
            >
              <ItemPhoto path={p.photo_path} category={p.category} alt="" className="h-11 w-11 flex-none rounded-[10px]" iconSize={28} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[15px] font-semibold">{p.name}</span>
                <span className="text-[13px] text-muted">
                  {p.catalog_code ? `${p.catalog_code} · ` : ''}
                  {CATEGORY_LABEL[p.category]} · {ownerName(p.owner_id, members)}
                </span>
              </span>
              {!p.in_rotation && <StatusBadge status={p.status} />}
              <ChevronIcon className="h-5 w-5 flex-none text-muted" />
            </Link>
          ))}
        </div>
        {missing > 0 && (
          <p className="m-0 text-sm text-muted">
            {missing === 1 ? '1 κομμάτι δεν βρέθηκε' : `${missing} κομμάτια δεν βρέθηκαν`} (ίσως διαγράφηκε).
          </p>
        )}

        {items.length > 0 && (
          <>
            <Field id="look-name" label="Όνομα συνόλου" placeholder="π.χ. Κυριακάτικο brunch" required value={name} onChange={(e) => setName(e.target.value)} />
            {error && <ErrorNote>{error}</ErrorNote>}
            <PrimaryButton type="submit" disabled={busy}>
              Αποθήκευση ως σύνολο
            </PrimaryButton>
          </>
        )}
        {items.length === 0 && <ErrorNote>Δεν βρέθηκαν κομμάτια σε αυτόν τον σύνδεσμο.</ErrorNote>}
      </form>
    </Screen>
  )
}
