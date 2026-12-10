import { useEffect, useState } from 'react'
import { copyQuietly, photoMessage } from '../lib/chatgpt'
import { usePhotoUrl } from '../lib/photos'
import { ChatGptLink } from './AskChatGpt'

type Piece = { id: string; name: string; photo_path: string | null; description: string | null }

/**
 * Sends a piece's photo to ChatGPT through the phone's share sheet, with a
 * message asking it to fill in (or check) the details via the wardrobe app.
 */
export function SharePhoto({ piece }: { piece: Piece }) {
  const url = usePhotoUrl(piece.photo_path)
  const [file, setFile] = useState<File | null>(null)
  const [failed, setFailed] = useState(false)
  const [fallback, setFallback] = useState(false)
  const message = photoMessage(piece, !!piece.description)

  // Fetch the photo ahead of time: browsers only open the share sheet
  // directly from a tap, so there is no time to download it then.
  useEffect(() => {
    if (!url) return
    let live = true
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status))
        return res.blob()
      })
      .then((blob) => {
        if (!live) return
        const type = blob.type || 'image/jpeg'
        const ext = type === 'image/jpeg' ? 'jpg' : (type.split('/')[1] ?? 'jpg')
        const base = piece.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'piece'
        setFile(new File([blob], `${base}.${ext}`, { type }))
      })
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [url, piece.name])

  if (!piece.photo_path) return null

  function share() {
    copyQuietly(message)
    if (file && navigator.canShare?.({ files: [file] })) {
      navigator.share({ files: [file], text: message }).catch(() => {})
    } else {
      setFallback(true)
    }
  }

  const ready = !!file || failed

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl bg-white p-4">
      <span className="text-[15px] font-semibold">{piece.description ? 'Έλεγχος στοιχείων' : 'Συμπλήρωση στοιχείων'}</span>
      <p className="m-0 text-sm leading-5 text-muted">
        Στέλνει τη φωτογραφία στο ChatGPT με σημείωμα να {piece.description ? 'ελέγξει' : 'συμπληρώσει'} τα στοιχεία
        αυτού του κομματιού. Διάλεξε ChatGPT στο μενού κοινοποίησης.
      </p>
      <button
        type="button"
        onClick={share}
        disabled={!ready}
        className="h-12 rounded-xl bg-plum px-4 text-[15px] font-semibold text-white hover:bg-plum-dark disabled:opacity-50"
      >
        {ready ? 'Στείλε τη φωτογραφία στο ChatGPT' : 'Προετοιμασία φωτογραφίας…'}
      </button>
      {fallback && (
        <div className="flex flex-col gap-2">
          <p className="m-0 text-sm leading-5 text-muted">
            Αυτός ο browser δεν μπορεί να κοινοποιήσει αρχεία (στο κινητό χρειάζεται η εγκατεστημένη εφαρμογή μέσω HTTPS).
            Αποθήκευσε τη φωτογραφία, άνοιξε το ChatGPT και επισύναψέ τη· το μήνυμα είναι ήδη συμπληρωμένο και αντιγραμμένο.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <a
              href={url ?? '#'}
              target="_blank"
              rel="noopener noreferrer"
              download={file?.name}
              className="flex h-11 items-center justify-center rounded-xl border border-[#DDD9D3] text-sm font-semibold text-ink no-underline"
            >
              Αποθήκευση φωτογραφίας
            </a>
            <ChatGptLink
              prompt={message}
              className="flex h-11 items-center justify-center rounded-xl border border-[#DDD9D3] text-sm font-semibold text-ink no-underline"
            >
              Άνοιγμα ChatGPT
            </ChatGptLink>
          </div>
        </div>
      )}
    </div>
  )
}
