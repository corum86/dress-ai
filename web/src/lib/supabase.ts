import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

if (!url || !key) {
  throw new Error('Ορίστε VITE_SUPABASE_URL και VITE_SUPABASE_PUBLISHABLE_KEY στο web/.env.local')
}

export const supabase = createClient<Database>(url, key)

export const BUCKET = (import.meta.env.VITE_STORAGE_BUCKET as string | undefined) ?? 'dress-ai-bkt'

export const MCP_URL = `${url.replace(/\/$/, '')}/functions/v1/mcp`

export type Item = Database['public']['Tables']['items']['Row']
export type Outfit = Database['public']['Tables']['outfits']['Row']
export type Member = Database['public']['Tables']['household_members']['Row']
export type Household = Database['public']['Tables']['households']['Row']
