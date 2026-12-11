import { type FormEvent, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { ItemPhoto } from '../components/ItemPhoto'
import { ErrorNote, Field, Loading, PrimaryButton, Screen, TopBar } from '../components/ui'
import { prefetchPhotoUrls } from '../lib/photos'
import { useSession } from '../lib/session'
import { type Item, supabase } from '../lib/supabase'

// Build an outfit by hand: name it and tap the pieces.
export default function NewOutfit() {
  const { household } = useSession()
  const navigate = useNavigate()
  const [items, setItems] = useState<Item[] | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [name, setName] = useState('')
  const [occasion, setOccasion] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('items')
      .select('*')
      .eq('in_rotation', true)
      .order('category')
      .order('name')
      .then(async ({ data }) => {
        await prefetchPhotoUrls((data ?? []).map((i) => i.photo_path))
        setItems(data ?? [])
      })
  }, [])

  function toggle(id: string) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!household || !items || picked.length === 0) return
    setBusy(true)
    setError(null)
    const owners = new Set(items.filter((i) => picked.includes(i.id)).map((i) => i.owner_id).filter(Boolean))
    const { data: outfit, error } = await supabase
      .from('outfits')
      .insert({
        household_id: household.id,
        name: name.trim(),
        occasion: occasion.trim() || null,
        kind: owners.size > 1 ? 'couple_set' : 'personal',
        created_by: 'user',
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
      .insert(picked.map((item_id, position) => ({ outfit_id: outfit.id, item_id, position })))
    if (linkError) {
      setError(linkError.message)
      setBusy(false)
      return
    }
    navigate(`/outfits/${outfit.id}`, { replace: true })
  }

  return (
    <Screen>
      <TopBar title="Νέο σύνολο" back="/outfits" />
      <form onSubmit={save} className="flex flex-col gap-5 px-5 md:max-w-4xl">
        <Field id="outfit-name" label="Όνομα συνόλου" placeholder="π.χ. Κυριακάτικο brunch" required value={name} onChange={(e) => setName(e.target.value)} />
        <Field id="occasion" label="Περίσταση (προαιρετικά)" placeholder="π.χ. Brunch" value={occasion} onChange={(e) => setOccasion(e.target.value)} />
        <div className="flex flex-col gap-2.5">
          <span className="text-[13px] font-medium text-muted">Κομμάτια · {picked.length} επιλεγμένα</span>
          {!items && <Loading />}
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
            {items?.map((i) => {
              const on = picked.includes(i.id)
              return (
                <button
                  key={i.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(i.id)}
                  className={`flex flex-col gap-1.5 rounded-2xl p-1 text-left ${on ? 'bg-plum-soft ring-2 ring-plum' : 'bg-transparent'}`}
                >
                  <ItemPhoto path={i.photo_path} category={i.category} alt="" className="h-26 rounded-xl" iconSize={44} />
                  <span className="line-clamp-2 px-1 text-[13px] font-semibold leading-4 text-ink">{i.name}</span>
                </button>
              )
            })}
          </div>
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        <PrimaryButton type="submit" disabled={busy || picked.length === 0}>
          Αποθήκευση συνόλου
        </PrimaryButton>
      </form>
    </Screen>
  )
}
