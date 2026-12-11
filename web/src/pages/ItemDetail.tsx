import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { AskChatGpt } from '../components/AskChatGpt'
import { ItemPhoto } from '../components/ItemPhoto'
import { ChevronIcon, SparkleIcon } from '../components/Icons'
import { SharePhoto } from '../components/SharePhoto'
import { ErrorNote, Loading, Screen, StatusBadge, Tag, TopBar } from '../components/ui'
import { pieceSuggestions } from '../lib/chatgpt'
import { STATUSES } from '../lib/constants'
import { CATEGORY_LABEL, FORMALITY_LABEL, list, SEASON_LABEL, shortDate, STATUS_LABEL } from '../lib/labels'
import { useLiveChanges } from '../lib/realtime'
import { ownerName, useSession } from '../lib/session'
import { type Item, supabase } from '../lib/supabase'

type OutfitLink = { id: string; name: string; created_by: string }

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted">{label}</span>
      <span className="text-[15px] font-medium leading-5">{children || '—'}</span>
    </div>
  )
}

export default function ItemDetail() {
  const { id } = useParams()
  const { members, household } = useSession()
  const [item, setItem] = useState<Item | null>(null)
  const [outfits, setOutfits] = useState<OutfitLink[]>([])
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  // The saved name, so a live update never overwrites what you are typing.
  const savedName = useRef<string | null>(null)

  const load = useCallback(async () => {
    if (!id) return
    const [{ data, error }, { data: links }] = await Promise.all([
      supabase.from('items').select('*').eq('id', id).single(),
      supabase.from('outfit_items').select('outfits(id, name, created_by)').eq('item_id', id),
    ])
    if (error) return setError(error.message)
    setItem(data)
    const previous = savedName.current
    setName((current) => (previous === null || current === previous ? data.name : current))
    savedName.current = data.name
    setOutfits((links ?? []).map((r) => r.outfits).filter((o): o is OutfitLink => !!o))
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  // When ChatGPT fills in or corrects this piece, the screen updates by itself.
  useLiveChanges(['items', 'outfits', 'outfit_items'], { onSettled: load }, household?.id)

  async function savePatch(patch: { status?: string; notes?: string | null }) {
    if (!item) return
    const { data, error } = await supabase.from('items').update(patch).eq('id', item.id).select('*').single()
    if (error) setError(error.message)
    else setItem(data)
  }

  async function saveName() {
    if (!item || !name.trim() || name === item.name) return
    const { data, error } = await supabase.from('items').update({ name: name.trim() }).eq('id', item.id).select('*').single()
    if (error) setError(error.message)
    else {
      savedName.current = data.name
      setItem(data)
    }
  }

  if (error && !item) {
    return (
      <Screen>
        <TopBar title="Κομμάτι" back="/" />
        <div className="px-5">
          <ErrorNote>{error}</ErrorNote>
        </div>
      </Screen>
    )
  }
  if (!item) return <Loading />

  return (
    <Screen>
      <TopBar title={item.catalog_code ?? 'Κομμάτι'} back="/" />
      <div className="detail-grid flex flex-col gap-5 px-5">
        <div className="relative">
          <ItemPhoto path={item.photo_path} category={item.category} alt={item.name} className="h-80 rounded-3xl shadow-[var(--shadow-card)] md:h-[30rem] lg:h-[36rem]" iconSize={160} />
          <span className="absolute left-3.5 top-3.5 rounded-full bg-white/90 px-2.5 py-1 text-[13px] font-medium">
            {ownerName(item.owner_id, members)}
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="piece-name" className="text-[13px] font-medium text-muted">
            Όνομα
          </label>
          <input
            id="piece-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className="h-13 w-full rounded-xl border border-[#DDD9D3] bg-white px-3.5 text-[18px] font-semibold outline-none focus:border-plum"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <StatusBadge status={item.status} className="self-center" />
          <Tag>{CATEGORY_LABEL[item.category]}</Tag>
          {item.section && item.section !== CATEGORY_LABEL[item.category] && <Tag>{item.section}</Tag>}
          {item.tags.map((t) => (
            <Tag key={t}>{t}</Tag>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-x-3.5 gap-y-4 rounded-2xl bg-white p-4 shadow-[var(--shadow-card)]">
          <Detail label="Χρώμα">{list(item.colours)}</Detail>
          <Detail label="Υλικό">{item.material}</Detail>
          <Detail label="Εποχή">{list(item.seasons, SEASON_LABEL)}</Detail>
          <Detail label="Ύφος">{item.formality ? (FORMALITY_LABEL[item.formality] ?? item.formality) : null}</Detail>
          <Detail label="Εφαρμογή">{item.fit}</Detail>
          <Detail label="Φορέθηκε τελευταία">{shortDate(item.last_worn_on)}</Detail>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-[var(--shadow-card)]">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="piece-status" className="text-xs text-muted">
              Κατάσταση
            </label>
            <select
              id="piece-status"
              value={item.status}
              onChange={(e) => savePatch({ status: e.target.value })}
              className="h-12 rounded-xl border border-[#DDD9D3] bg-white px-3 text-[15px]"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
            {!item.in_rotation && (
              <span className="text-xs leading-[17px] text-muted">Δεν μπαίνει σε σύνολα που προτείνει το ChatGPT.</span>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="piece-notes" className="text-xs text-muted">
              Σημείωση
            </label>
            <textarea
              id="piece-notes"
              key={item.notes ?? ''}
              defaultValue={item.notes ?? ''}
              rows={2}
              placeholder="π.χ. Όχι για τη δουλειά."
              onBlur={(e) => {
                const v = e.target.value.trim() || null
                if (v !== item.notes) savePatch({ notes: v })
              }}
              className="w-full resize-none rounded-xl border border-[#DDD9D3] bg-white px-3.5 py-2.5 text-[15px] leading-5 outline-none focus:border-plum"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-2xl bg-plum-soft p-4">
          <span className="flex items-center gap-2 text-[15px] font-semibold text-plum">
            <SparkleIcon className="h-4 w-4" />
            Τι ξέρει το ChatGPT
          </span>
          <p className="m-0 text-sm leading-[21px] text-[#3A3840]">
            {item.description ?? 'Δεν υπάρχει περιγραφή ακόμη.'}
          </p>
          <p className="m-0 text-xs leading-[17px] text-muted">
            {item.description
              ? 'Κάτι δεν ταιριάζει; Ζήτα από το ChatGPT να το ελέγξει με τη φωτογραφία.'
              : 'Πάτα «Ρώτα το ChatGPT» και στείλε τη φωτογραφία· το ChatGPT συμπληρώνει τα στοιχεία.'}
          </p>
        </div>
        <AskChatGpt
          suggestions={pieceSuggestions(item)}
          context={`Για το κομμάτι «${item.name}» (id ${item.id}):`}
          placeholder="π.χ. μπορώ να το φορέσω σε γάμο;"
        >
          <SharePhoto piece={item} />
        </AskChatGpt>
        {error && <ErrorNote>{error}</ErrorNote>}

        <div className="flex flex-col gap-2.5">
          <h2 className="m-0 font-display text-lg font-semibold">
            {outfits.length === 1 ? 'Σε 1 σύνολο' : `Σε ${outfits.length} σύνολα`}
          </h2>
          {outfits.length > 0 && (
            <div className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-[var(--shadow-card)]">
              {outfits.map((o) => (
                <Link
                  key={o.id}
                  to={`/outfits/${o.id}`}
                  className="flex h-15 items-center justify-between border-b border-[#EFECE8] px-4 text-ink no-underline last:border-b-0"
                >
                  <span className="flex flex-col">
                    <span className="text-[15px] font-semibold">{o.name}</span>
                    <span className="text-[13px] text-muted">{o.created_by === 'chatgpt' ? 'από το ChatGPT' : 'δικό σας'}</span>
                  </span>
                  <ChevronIcon className="h-5 w-5 text-muted" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </Screen>
  )
}
