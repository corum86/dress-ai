import { usePhotoUrl } from '../lib/photos'
import { CATEGORY_TINT, GarmentIcon } from './GarmentIcon'

export function ItemPhoto({
  path,
  category,
  alt,
  className = '',
  iconSize = 72,
}: {
  path: string | null
  category: string
  alt: string
  className?: string
  iconSize?: number
}) {
  const url = usePhotoUrl(path)
  const tint = CATEGORY_TINT[category] ?? CATEGORY_TINT.other
  return (
    <div className={`relative flex items-center justify-center overflow-hidden ${className}`} style={{ background: tint.bg }}>
      {url ? (
        <img src={url} alt={alt} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
      ) : (
        <GarmentIcon category={category} size={iconSize} />
      )}
    </div>
  )
}
