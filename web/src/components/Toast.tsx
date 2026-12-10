import { useCallback, useEffect, useRef, useState } from 'react'

/** A small message that fades after a few seconds. Returns [element, show]. */
export function useToast() {
  const [message, setMessage] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const show = useCallback((text: string) => {
    window.clearTimeout(timer.current)
    setMessage(text)
    timer.current = window.setTimeout(() => setMessage(null), 3500)
  }, [])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const element = message ? (
    <div
      role="status"
      className="fixed inset-x-0 bottom-28 z-30 mx-auto w-fit max-w-[90%] rounded-full bg-ink px-4 py-2.5 text-center text-sm font-medium text-white shadow-lg"
    >
      {message}
    </div>
  ) : null

  return [element, show] as const
}
