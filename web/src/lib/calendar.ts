import { OUTFIT_SELECT } from './outfits'
import { supabase } from './supabase'

// Calendar days are plain local dates, YYYY-MM-DD; weeks start on Monday.

export function isoDay(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** A YYYY-MM-DD string as a local Date at midnight. */
export function parseDay(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(day: string, n: number) {
  const d = parseDay(day)
  d.setDate(d.getDate() + n)
  return isoDay(d)
}

export const todayIso = () => isoDay(new Date())

export function mondayOf(day: string) {
  return addDays(day, -((parseDay(day).getDay() + 6) % 7))
}

/** The Monday of a ?week= value, or of this week if it is missing or invalid. */
export function weekFromParam(param: string | null) {
  if (param && /^\d{4}-\d{2}-\d{2}$/.test(param) && !Number.isNaN(parseDay(param).getTime())) return mondayOf(param)
  return mondayOf(todayIso())
}

export const weekDays = (monday: string) => Array.from({ length: 7 }, (_, i) => addDays(monday, i))

export function dayLabel(day: string) {
  return parseDay(day).toLocaleDateString('el-GR', { weekday: 'long', day: 'numeric', month: 'short' })
}

export function weekLabel(monday: string) {
  const fmt = (day: string) => parseDay(day).toLocaleDateString('el-GR', { day: 'numeric', month: 'short' })
  return `${fmt(monday)} – ${fmt(addDays(monday, 6))}`
}

const ENTRY_SELECT = `id, day, wearer_id, note, created_by, outfits(${OUTFIT_SELECT})` as const

export async function fetchCalendar(from: string, to: string) {
  return supabase.from('calendar_entries').select(ENTRY_SELECT).gte('day', from).lte('day', to).order('day')
}

export type CalendarEntry = NonNullable<Awaited<ReturnType<typeof fetchCalendar>>['data']>[number]
