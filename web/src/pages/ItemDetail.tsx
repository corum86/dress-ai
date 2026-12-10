import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { AskChatGpt } from '../components/AskChatGpt'
import { ItemPhoto } from '../components/ItemPhoto'
import { ChevronIcon, SparkleIcon } from '../components/Icons'
import { SharePhoto } from '../components/SharePhoto'
import { ErrorNote, Loading, Screen, Tag, TopBar } from '../components/ui'
import { pieceSuggestions } from '../lib/chatgpt'
import { CATEGORY_LABEL, list, shortDate } from '../lib/labels'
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
        <TopBar title="Piece" back="/" />
        <div className="px-5">
          <ErrorNote>{error}</ErrorNote>
        </div>
      </Screen>
    )
  }
  if (!item) return <Loading />

  return (
    <Screen>
      <TopBar title="Piece" back="/" />
      <div className="flex flex-col gap-5 px-5">
        <div className="relative">
          <ItemPhoto path={item.photo_path} category={item.category} alt={item.name} className="h-80 rounded-3xl" iconSize={160} />
          <span className="absolute left-3.5 top-3.5 rounded-full bg-white/90 px-2.5 py-1 text-[13px] font-medium">
            {ownerName(item.owner_id, members)}
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="piece-name" className="text-[13px] font-medium text-muted">
            Name
          </label>
          <input
            id="piece-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className="h-13 w-full rounded-xl border border-[#DDD9D3] bg-white px-3.5 font-display text-[19px] font-semibold outline-none focus:border-plum"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Tag>{CATEGORY_LABEL[item.category]}</Tag>
          {item.tags.map((t) => (
            <Tag key={t}>{t}</Tag>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-x-3.5 gap-y-4 rounded-2xl bg-white p-4">
          <Detail label="Colour">{list(item.colours)}</Detail>
          <Detail label="Material">{item.material}</Detail>
          <Detail label="Season">{list(item.seasons)}</Detail>
          <Detail label="Formality">{item.formality}</Detail>
          <Detail label="Fit">{item.fit}</Detail>
          <Detail label="Last worn">{shortDate(item.last_worn_on)}</Detail>
        </div>

        <div className="flex flex-col gap-2 rounded-2xl bg-plum-soft p-4">
          <span className="flex items-center gap-2 text-[15px] font-semibold text-plum">
            <SparkleIcon className="h-4 w-4" />
            What ChatGPT knows
          </span>
          <p className="m-0 text-sm leading-[21px] text-[#3A3840]">
            {item.description ?? 'No details yet.'}
          </p>
          <p className="m-0 text-xs leading-[17px] text-muted">
            {item.description
              ? 'Something off? Ask ChatGPT below to check it against the photo.'
              : 'Tap Ask ChatGPT below and send the photo; ChatGPT fills in the details.'}
          </p>
        </div>
        <AskChatGpt
          suggestions={pieceSuggestions(item)}
          context={`About my piece "${item.name}" (piece id ${item.id}):`}
          placeholder="e.g. can I wear it to a wedding?"
        >
          <SharePhoto piece={item} />
        </AskChatGpt>
        {error && <ErrorNote>{error}</ErrorNote>}

        <div className="flex flex-col gap-2.5">
          <h2 className="m-0 font-display text-lg font-semibold">
            {outfits.length === 1 ? 'In 1 outfit' : `In ${outfits.length} outfits`}
          </h2>
          {outfits.length > 0 && (
            <div className="flex flex-col overflow-hidden rounded-2xl bg-white">
              {outfits.map((o) => (
                <Link
                  key={o.id}
                  to={`/outfits/${o.id}`}
                  className="flex h-15 items-center justify-between border-b border-[#EFECE8] px-4 text-ink no-underline last:border-b-0"
                >
                  <span className="flex flex-col">
                    <span className="text-[15px] font-semibold">{o.name}</span>
                    <span className="text-[13px] text-muted">{o.created_by === 'chatgpt' ? 'from ChatGPT' : 'made by you'}</span>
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
