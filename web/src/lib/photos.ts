import { useEffect, useState } from 'react'
import { BUCKET, supabase } from './supabase'

// Signed URLs last an hour; cache them for 50 minutes so lists don't re-sign.
const cache = new Map<string, { url: string; expires: number }>()

export async function signedPhotoUrl(path: string): Promise<string | null> {
  const hit = cache.get(path)
  if (hit && hit.expires > Date.now()) return hit.url
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600)
  if (!data) return null
  cache.set(path, { url: data.signedUrl, expires: Date.now() + 50 * 60 * 1000 })
  return data.signedUrl
}

/** Sign many photos in one request (the wardrobe grid has hundreds). */
export async function prefetchPhotoUrls(paths: (string | null)[]) {
  const todo = [...new Set(paths.filter((p): p is string => !!p && (cache.get(p)?.expires ?? 0) <= Date.now()))]
  for (let n = 0; n < todo.length; n += 100) {
    const { data } = await supabase.storage.from(BUCKET).createSignedUrls(todo.slice(n, n + 100), 3600)
    for (const row of data ?? []) {
      if (row.path && row.signedUrl) cache.set(row.path, { url: row.signedUrl, expires: Date.now() + 50 * 60 * 1000 })
    }
  }
}

export function usePhotoUrl(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(() => (path ? (cache.get(path)?.url ?? null) : null))
  useEffect(() => {
    let live = true
    if (!path) {
      setUrl(null)
      return
    }
    signedPhotoUrl(path).then((u) => live && setUrl(u))
    return () => {
      live = false
    }
  }, [path])
  return url
}

// Shrink photos before upload: phones take 4000px+ images.
export async function shrinkImage(file: File, maxSide = 1600): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Δεν ήταν δυνατή η ανάγνωση της φωτογραφίας'))), 'image/jpeg', 0.85),
  )
}
