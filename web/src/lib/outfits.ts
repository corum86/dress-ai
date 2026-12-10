import { supabase } from './supabase'

export const OUTFIT_SELECT =
  'id, name, kind, occasion, note, created_by, is_favourite, last_worn_on, created_at, outfit_items(position, items(id, catalog_code, name, category, status, photo_path, owner_id))'

export async function fetchOutfits() {
  return supabase.from('outfits').select(OUTFIT_SELECT).order('created_at', { ascending: false })
}

export async function fetchOutfit(id: string) {
  return supabase.from('outfits').select(OUTFIT_SELECT).eq('id', id).single()
}

type Fetched = NonNullable<Awaited<ReturnType<typeof fetchOutfit>>['data']>
export type OutfitWithPieces = Fetched

export function piecesOf(outfit: OutfitWithPieces) {
  return [...outfit.outfit_items]
    .sort((a, b) => a.position - b.position)
    .map((oi) => oi.items)
    .filter((i): i is NonNullable<typeof i> => !!i)
}
