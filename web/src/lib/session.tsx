import type { Session } from '@supabase/supabase-js'
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react'
import { type Household, type Member, supabase } from './supabase'

type SessionState = {
  loading: boolean
  session: Session | null
  household: Household | null
  members: Member[]
  me: Member | null
  refresh: () => Promise<void>
}

const SessionContext = createContext<SessionState | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [household, setHousehold] = useState<Household | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [householdReady, setHouseholdReady] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id

  const refresh = useCallback(async () => {
    if (!userId) {
      setHousehold(null)
      setMembers([])
      setHouseholdReady(true)
      return
    }
    // RLS only returns memberships of households this user belongs to.
    const { data: rows } = await supabase.from('household_members').select('*')
    const mine = rows?.find((m) => m.user_id === userId)
    if (!mine) {
      setHousehold(null)
      setMembers([])
    } else {
      const { data: h } = await supabase.from('households').select('*').eq('id', mine.household_id).single()
      setHousehold(h)
      setMembers((rows ?? []).filter((m) => m.household_id === mine.household_id))
    }
    setHouseholdReady(true)
  }, [userId])

  useEffect(() => {
    setHouseholdReady(false)
    refresh()
  }, [refresh])

  const me = members.find((m) => m.user_id === userId) ?? null
  const loading = !authReady || (!!session && !householdReady)

  return (
    <SessionContext.Provider value={{ loading, session, household, members, me, refresh }}>
      {children}
    </SessionContext.Provider>
  )
}

export function useSession() {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside SessionProvider')
  return ctx
}

export function ownerName(ownerId: string | null, members: Member[]) {
  if (!ownerId) return 'Shared'
  return members.find((m) => m.user_id === ownerId)?.display_name ?? 'Unknown'
}

// Only follow relative paths after sign-in, never another origin.
export function safeNext(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return '/'
  return next
}
