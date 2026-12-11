import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AskChatGpt } from '../components/AskChatGpt'
import { BackIcon, ChevronIcon } from '../components/Icons'
import { ItemPhoto } from '../components/ItemPhoto'
import { useToast } from '../components/Toast'
import { ChatGptBadge, ErrorNote, Loading, PageTitle, Screen } from '../components/ui'
import {
  addDays,
  type CalendarEntry,
  dayLabel,
  fetchCalendar,
  mondayOf,
  todayIso,
  weekDays,
  weekFromParam,
  weekLabel,
} from '../lib/calendar'
import { calendarSuggestions } from '../lib/chatgpt'
import { piecesOf } from '../lib/outfits'
import { prefetchPhotoUrls } from '../lib/photos'
import { useLiveChanges } from '../lib/realtime'
import { useSession } from '../lib/session'
import { supabase } from '../lib/supabase'

// The week's plan, mostly filled in by ChatGPT (plan_outfits). /calendar?week=YYYY-MM-DD
export default function Calendar() {
  const [params, setParams] = useSearchParams()
  const { household, members, me } = useSession()
  const monday = weekFromParam(params.get('week'))
  const sunday = addDays(monday, 6)
  const today = todayIso()
  const thisWeek = mondayOf(today)

  const [entries, setEntries] = useState<CalendarEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [toast, showToast] = useToast()

  // The week on screen, so a slow answer for a week you already left is dropped.
  const shownWeek = useRef(monday)
  useEffect(() => {
    shownWeek.current = monday
  }, [monday])

  const load = useCallback(async () => {
    const { data, error } = await fetchCalendar(monday, sunday)
    if (shownWeek.current !== monday) return
    setError(error ? error.message : null)
    await prefetchPhotoUrls((data ?? []).flatMap((e) => (e.outfits ? piecesOf(e.outfits).map((p) => p.photo_path) : [])))
    if (shownWeek.current === monday) setEntries(data ?? [])
  }, [monday, sunday])

  useEffect(() => {
    setEntries(null)
    load()
  }, [load])

  // ChatGPT's plans appear while you look at the week.
  useLiveChanges(
    ['calendar_entries', 'outfits', 'outfit_items'],
    {
      onChange: (c) => {
        if (c.table === 'calendar_entries' && c.eventType === 'INSERT' && c.row.created_by === 'chatgpt') {
          showToast(`Το ChatGPT πρόσθεσε σύνολο για ${dayLabel(String(c.row.day))}`)
        }
      },
      onSettled: load,
    },
    household?.id,
  )

  const goTo = (week: string) => setParams(week === thisWeek ? {} : { week }, { replace: true })

  async function remove(entry: CalendarEntry) {
    const { error } = await supabase.from('calendar_entries').delete().eq('id', entry.id)
    if (error) return setError(error.message)
    setEntries((list) => list?.filter((e) => e.id !== entry.id) ?? null)
  }

  // Me first, then the partner, then plans for both.
  const rank = (e: CalendarEntry) => (e.wearer_id === me?.user_id ? 0 : e.wearer_id ? 1 : 2)
  const wearer = (e: CalendarEntry) =>
    e.wearer_id ? (members.find((m) => m.user_id === e.wearer_id)?.display_name ?? 'Άγνωστο') : 'Και οι δύο'

  return (
    <Screen tabs>
      <div className="flex flex-col gap-3.5 px-5 pb-3.5 pt-5">
        <PageTitle action={<AskChatGpt compact suggestions={calendarSuggestions(monday, sunday, addDays(monday, 5))} />}>
          Εβδομάδα
        </PageTitle>
        <div className="flex h-13 items-center justify-between rounded-2xl bg-white px-1">
          <button
            type="button"
            aria-label="Προηγούμενη εβδομάδα"
            onClick={() => goTo(addDays(monday, -7))}
            className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-chip"
          >
            <BackIcon className="h-5 w-5" />
          </button>
          <div className="flex flex-col items-center">
            <span className="text-[15px] font-semibold">{weekLabel(monday)}</span>
            {monday === thisWeek ? (
              <span className="text-xs text-muted">Αυτή την εβδομάδα</span>
            ) : (
              <button type="button" onClick={() => goTo(thisWeek)} className="text-xs font-semibold text-plum">
                Πήγαινε στη σημερινή
              </button>
            )}
          </div>
          <button
            type="button"
            aria-label="Επόμενη εβδομάδα"
            onClick={() => goTo(addDays(monday, 7))}
            className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-chip"
          >
            <ChevronIcon className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-4 px-5">
        {error && <ErrorNote>{error}</ErrorNote>}
        {!entries && <Loading />}
        {entries &&
          weekDays(monday).map((day) => {
            const planned = entries.filter((e) => e.day === day).sort((a, b) => rank(a) - rank(b))
            const isToday = day === today
            return (
              <section key={day} aria-label={dayLabel(day)} className="flex flex-col gap-2">
                <h2 className={`m-0 flex items-center gap-2 text-[15px] font-semibold capitalize ${day < today ? 'text-muted' : ''}`}>
                  {dayLabel(day)}
                  {isToday && <span className="rounded-full bg-plum px-2 py-0.5 text-xs normal-case text-white">Σήμερα</span>}
                </h2>
                {planned.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#D6D2CB] px-4 py-3 text-sm text-muted">
                    Τίποτα προγραμματισμένο
                  </div>
                ) : (
                  planned.map((e) => {
                    const outfit = e.outfits
                    if (!outfit) return null
                    const pieces = piecesOf(outfit)
                    return (
                      <div
                        key={e.id}
                        className={`flex items-center gap-3 rounded-[18px] bg-white p-3 ${isToday ? 'ring-2 ring-plum/30' : ''}`}
                      >
                        <Link to={`/outfits/${outfit.id}`} className="flex min-w-0 flex-1 items-center gap-3 text-ink no-underline">
                          <div aria-hidden="true" className="grid h-20 w-20 flex-none grid-cols-2 gap-0.5">
                            {[0, 1, 2, 3].map((n) =>
                              pieces[n] ? (
                                <ItemPhoto
                                  key={n}
                                  path={pieces[n].photo_path}
                                  category={pieces[n].category}
                                  alt=""
                                  className="rounded-lg"
                                  iconSize={22}
                                />
                              ) : (
                                <div key={n} className="rounded-lg bg-[#F3F1EE]" />
                              ),
                            )}
                          </div>
                          <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                            <span className="text-xs font-semibold text-muted">{wearer(e)}</span>
                            <span className="font-display text-base font-semibold leading-5">{outfit.name}</span>
                            {e.note && <span className="text-[13px] leading-[18px] text-[#3A3840]">{e.note}</span>}
                            {e.created_by === 'chatgpt' && <ChatGptBadge />}
                          </div>
                        </Link>
                        <button
                          type="button"
                          aria-label={`Αφαίρεση «${outfit.name}» από ${dayLabel(day)}`}
                          onClick={() => remove(e)}
                          className="flex h-11 w-11 flex-none items-center justify-center rounded-full text-lg text-muted hover:bg-chip"
                        >
                          ×
                        </button>
                      </div>
                    )
                  })
                )}
              </section>
            )
          })}
      </div>
      {toast}
    </Screen>
  )
}
