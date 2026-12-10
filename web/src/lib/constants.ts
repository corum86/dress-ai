// Allowed values for items and outfits (match the CHECK constraints in supabase/migrations).
export const CATEGORIES = [
  'tops',
  'bottoms',
  'skirts',
  'dresses',
  'sets',
  'outerwear',
  'shoes',
  'bags',
  'jewellery',
  'belts',
  'accessories',
  'other',
] as const
export const STATUSES = ['keep', 'trial', 'repair', 'out', 'memento', 'confirm', 'leaving', 'casual'] as const
export const ROTATION_STATUSES = ['keep', 'trial', 'casual'] as const
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const
export const FORMALITIES = ['casual', 'smart-casual', 'business', 'formal', 'sport'] as const
