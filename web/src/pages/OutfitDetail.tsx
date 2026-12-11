import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { AskChatGpt } from '../components/AskChatGpt'
import { ItemPhoto } from '../components/ItemPhoto'
import { ChevronIcon, HeartIcon } from '../components/Icons'
import { ChatGptBadge, ErrorNote, Loading, PrimaryButton, Screen, Tag, TopBar } from '../components/ui'
import { outfitSuggestions } from '../lib/chatgpt'
import { CATEGORY_LABEL, shortDate } from '../lib/labels'
import { fetchOutfit, type OutfitWithPieces, piecesOf } from '../lib/outfits'
import { useLiveChanges } from '../lib/realtime'
import { ownerName, useSession } from '../lib/session'
import { supabase } from '../lib/supabase'

export default function OutfitDetail() {
  const { id } = useParams()
  const { members, household } = useSession()
  const [outfit, setOutfit] = useState<OutfitWithPieces | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  // The saved name, so a live update never overwrites what you are typing.
  const savedName = useRef<string | null>(null)

  const load = useCallback(async () => {
    if (!id) return
    const { data, error } = await fetchOutfit(id)
    if (error) return setError(error.message)
    setOutfit(data)
    const previous = savedName.current
    setName((current) => (previous === null || current === previous ? data.name : current))
    savedName.current = data.name
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  // Follows changes ChatGPT makes to this outfit (renames, swapped pieces).
  useLiveChanges(['outfits', 'outfit_items'], { onSettled: load }, household?.id)

  async function update(patch: { name?: string; is_favourite?: boolean; last_worn_on?: string }) {
    if (!outfit) return
    const { error } = await supabase.from('outfits').update(patch).eq('id', outfit.id)
    if (error) return setError(error.message)
    if (patch.name) savedName.current = patch.name
    setOutfit({ ...outfit, ...patch })
  }

  async function woreToday() {
    if (!outfit) return
    const today = new Date().toISOString().slice(0, 10)
    await update({ last_worn_on: today })
    const ids = piecesOf(outfit).map((p) => p.id)
    if (ids.length) await supabase.from('items').update({ last_worn_on: today }).in('id', ids)
  }

  if (error && !outfit) {
    return (
      <Screen>
        <TopBar title="Σύνολο" back="/outfits" />
        <div className="px-5">
          <ErrorNote>{error}</ErrorNote>
        </div>
      </Screen>
    )
  }
  if (!outfit) return <Loading />
  const pieces = piecesOf(outfit)

  return (
    <Screen>
      <TopBar
        title={outfit.kind === 'couple_set' ? 'Σετ για δύο' : 'Σύνολο'}
        back="/outfits"
        action={
          <button
            type="button"
            aria-label="Αγαπημένο"
            aria-pressed={outfit.is_favourite}
            onClick={() => update({ is_favourite: !outfit.is_favourite })}
            className="flex h-11 w-11 items-center justify-center rounded-full text-plum"
          >
            <HeartIcon className="h-6 w-6" filled={outfit.is_favourite} />
          </button>
        }
      />
      <div className="detail-grid flex flex-col gap-5 px-5">
        <div aria-hidden="true" className="grid grid-cols-2 gap-2.5">
          {pieces.slice(0, 4).map((p) => (
            <ItemPhoto key={p.id} path={p.photo_path} category={p.category} alt="" className="h-38 rounded-2xl md:h-56 lg:h-64" iconSize={88} />
          ))}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="outfit-name" className="text-[13px] font-medium text-muted">
            Όνομα συνόλου
          </label>
          <input
            id="outfit-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() && name !== outfit.name && update({ name: name.trim() })}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className="h-13 w-full rounded-xl border border-[#DDD9D3] bg-white px-3.5 text-[18px] font-semibold outline-none focus:border-plum"
          />
          <div className="flex items-center gap-2 pt-1">
            {outfit.created_by === 'chatgpt' ? (
              <ChatGptBadge>Πρόταση του ChatGPT</ChatGptBadge>
            ) : (
              <span className="rounded-full bg-chip px-2 py-0.5 text-xs font-semibold text-[#3A3840]">Δικό σας</span>
            )}
            <span className="text-[13px] text-muted">{shortDate(outfit.created_at)}</span>
          </div>
        </div>

        {outfit.note && (
          <div className="flex flex-col gap-2 rounded-2xl bg-plum-soft p-4">
            <span className="text-[15px] font-semibold text-plum">Γιατί λειτουργεί</span>
            <p className="m-0 text-sm leading-[21px] text-[#3A3840]">{outfit.note}</p>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {outfit.occasion && <Tag>{outfit.occasion}</Tag>}
          {outfit.last_worn_on && <Tag>Φορέθηκε {shortDate(outfit.last_worn_on)}</Tag>}
        </div>

        <div className="flex flex-col gap-2.5">
          <h2 className="m-0 font-display text-lg font-semibold">Κομμάτια · {pieces.length}</h2>
          <div className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-[var(--shadow-card)]">
            {pieces.map((p) => (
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
                <ChevronIcon className="h-5 w-5 text-muted" />
              </Link>
            ))}
          </div>
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        <AskChatGpt
          suggestions={outfitSuggestions(outfit)}
          context={`Για το σύνολο «${outfit.name}» (id ${outfit.id}):`}
          placeholder="π.χ. ποια παπούτσια θα ταίριαζαν;"
        />
        <PrimaryButton type="button" onClick={woreToday}>
          Το φόρεσα σήμερα
        </PrimaryButton>
      </div>
    </Screen>
  )
}
