import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { AskChatGpt } from '../components/AskChatGpt'
import { ItemPhoto } from '../components/ItemPhoto'
import { PlusIcon } from '../components/Icons'
import { useToast } from '../components/Toast'
import { ChatGptBadge, ErrorNote, FilterChips, Loading, PageTitle, Screen, Segmented } from '../components/ui'
import { outfitsSuggestions } from '../lib/chatgpt'
import { fetchOutfits, type OutfitWithPieces, piecesOf } from '../lib/outfits'
import { useLiveChanges } from '../lib/realtime'
import { ownerName, useSession } from '../lib/session'

type Filter = 'all' | 'chatgpt' | 'user' | 'favourites'

export default function Outfits() {
  const { members, household } = useSession()
  const [outfits, setOutfits] = useState<OutfitWithPieces[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [kind, setKind] = useState<'personal' | 'couple_set'>('personal')
  const [filter, setFilter] = useState<Filter>('all')

  const [toast, showToast] = useToast()

  const load = useCallback(async () => {
    const { data, error } = await fetchOutfits()
    setError(error ? error.message : null)
    setOutfits(data ?? [])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Outfits ChatGPT saves appear while you look at the list.
  useLiveChanges(
    ['outfits', 'outfit_items'],
    {
      onChange: (c) => {
        if (c.table === 'outfits' && c.eventType === 'INSERT') {
          const who = c.row.created_by === 'chatgpt' ? 'Το ChatGPT αποθήκευσε το' : 'Νέο σύνολο:'
          showToast(`${who} «${String(c.row.name ?? '')}»`)
        }
      },
      onSettled: load,
    },
    household?.id,
  )

  const shown = (outfits ?? []).filter(
    (o) =>
      o.kind === kind &&
      (filter === 'all' ||
        (filter === 'favourites' ? o.is_favourite : o.created_by === filter)),
  )

  return (
    <Screen tabs>
      <div className="flex flex-col gap-3.5 px-5 pb-3.5 pt-5">
        <PageTitle
          action={
            <div className="flex items-center gap-2">
              <AskChatGpt compact suggestions={outfitsSuggestions()} />
              <Link
                to="/outfits/new"
                aria-label="Νέο σύνολο"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white text-ink"
              >
                <PlusIcon className="h-5 w-5" />
              </Link>
            </div>
          }
        >
          Σύνολα
        </PageTitle>
        <Segmented
          label="Τύπος"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'personal', label: 'Σύνολα' },
            { value: 'couple_set', label: 'Σετ για δύο' },
          ]}
        />
        <FilterChips<Filter>
          label="Φίλτρο"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'Όλα' },
            { value: 'chatgpt', label: 'Από το ChatGPT' },
            { value: 'user', label: 'Δικά μας' },
            { value: 'favourites', label: 'Αγαπημένα' },
          ]}
        />
      </div>
      <div className="flex flex-col gap-3.5 px-5 md:grid md:grid-cols-2 md:gap-5 xl:grid-cols-3">
        {error && <ErrorNote>{error}</ErrorNote>}
        {!outfits && <Loading />}
        {outfits && shown.length === 0 && (
          <div className="rounded-3xl bg-white p-8 text-center text-sm text-muted shadow-[var(--shadow-card)] md:col-span-full">
            Δεν υπάρχουν {kind === 'couple_set' ? 'σετ για δύο' : 'σύνολα'} ακόμη. Ζήτα ιδέες από το ChatGPT ή πάτα + για να φτιάξεις ένα.
          </div>
        )}
        {shown.map((o) => {
          const pieces = piecesOf(o)
          const owners = [...new Set(pieces.map((p) => ownerName(p.owner_id, members)))]
          return (
            <Link key={o.id} to={`/outfits/${o.id}`} className="group flex items-center gap-3.5 rounded-[22px] bg-white p-3 text-ink no-underline shadow-[var(--shadow-card)] transition-shadow duration-200 hover:shadow-[var(--shadow-lift)]">
              <div aria-hidden="true" className="grid h-28 w-28 flex-none grid-cols-2 gap-1">
                {[0, 1, 2, 3].map((n) =>
                  pieces[n] ? (
                    <ItemPhoto key={n} path={pieces[n].photo_path} category={pieces[n].category} alt="" className="rounded-[10px]" iconSize={32} />
                  ) : (
                    <div key={n} className="rounded-[10px] border border-dashed border-[#D6D2CB] bg-[#F3F1EE]" />
                  ),
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
                {o.created_by === 'chatgpt' ? (
                  <ChatGptBadge />
                ) : (
                  <span className="rounded-full bg-chip px-2 py-0.5 text-xs font-semibold text-[#3A3840]">Δικό σας</span>
                )}
                <span className="text-[17px] font-semibold leading-[22px] group-hover:text-plum">{o.name}</span>
                <span className="text-[13px] text-muted">
                  {pieces.length} {pieces.length === 1 ? 'κομμάτι' : 'κομμάτια'} · {owners.join(' + ')}
                </span>
                {o.occasion && <span className="rounded-md bg-[#F0EEEA] px-2 py-0.5 text-xs text-[#3A3840]">{o.occasion}</span>}
              </div>
            </Link>
          )
        })}
      </div>
      {toast}
    </Screen>
  )
}
