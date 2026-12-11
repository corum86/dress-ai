import { useEffect, useRef } from 'react'
import { supabase } from './supabase'

type Table = 'items' | 'outfits' | 'outfit_items' | 'calendar_entries'

export type LiveChange = {
  table: Table
  eventType: 'INSERT' | 'UPDATE' | 'DELETE'
  row: Record<string, unknown>
}

/**
 * Listens for changes to the given tables (made by ChatGPT, the partner, or
 * another tab). onChange fires per change; onSettled fires once a burst of
 * changes has finished, which is the moment to refetch.
 */
export function useLiveChanges(
  tables: Table[],
  handlers: { onChange?: (change: LiveChange) => void; onSettled?: () => void },
  householdId?: string,
) {
  const latest = useRef(handlers)
  useEffect(() => {
    latest.current = handlers
  })
  const key = tables.join(',')

  useEffect(() => {
    let timer: number | undefined
    const channel = supabase.channel(`live:${key}:${crypto.randomUUID()}`)
    for (const table of key.split(',') as Table[]) {
      // outfit_items has no household_id; RLS still limits what arrives.
      const filter = householdId && table !== 'outfit_items' ? `household_id=eq.${householdId}` : undefined
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) },
        (payload) => {
          const row = (payload.eventType === 'DELETE' ? payload.old : payload.new) as Record<string, unknown>
          latest.current.onChange?.({ table, eventType: payload.eventType, row })
          window.clearTimeout(timer)
          timer = window.setTimeout(() => latest.current.onSettled?.(), 400)
        },
      )
    }
    channel.subscribe()
    return () => {
      window.clearTimeout(timer)
      supabase.removeChannel(channel)
    }
  }, [key, householdId])
}
