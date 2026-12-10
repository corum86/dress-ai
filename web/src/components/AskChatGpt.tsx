import { type ReactNode, useId, useRef, useState } from 'react'
import { CHATGPT_APP_NAME, chatGptUrl, copyQuietly, freeQuestion, type Suggestion } from '../lib/chatgpt'
import { SparkleIcon } from './Icons'

/** Opens ChatGPT with a question filled in, and copies it as a fallback. */
export function ChatGptLink({
  prompt,
  className,
  onOpen,
  children,
}: {
  prompt: string
  className?: string
  onOpen?: () => void
  children: ReactNode
}) {
  return (
    <a
      href={chatGptUrl(prompt)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        copyQuietly(prompt)
        onOpen?.()
      }}
      className={className}
    >
      {children}
    </a>
  )
}

/**
 * "Ask ChatGPT" button that opens a sheet with ready-made questions for this
 * screen, a free-text question, and optional extra actions (children).
 */
export function AskChatGpt({
  suggestions,
  context,
  placeholder = 'Ρώτα ό,τι θέλεις για τη γκαρνταρόμπα',
  compact = false,
  children,
}: {
  suggestions: Suggestion[]
  /** Put in front of a typed question, e.g. which piece this screen shows. */
  context?: string
  placeholder?: string
  compact?: boolean
  children?: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const inputId = useId()
  const [text, setText] = useState('')
  const typed = text.trim() ? freeQuestion(text, context) : null

  const close = () => dialog.current?.close()

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className={
          compact
            ? 'flex h-11 items-center gap-1.5 rounded-full bg-plum-soft px-3.5 text-sm font-semibold text-plum'
            : 'flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-plum-soft text-[15px] font-semibold text-plum'
        }
      >
        <SparkleIcon className="h-4 w-4" />
        Ρώτα το ChatGPT
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={`${inputId}-title`}
        onClick={(e) => e.target === dialog.current && close()}
        className="mx-auto mb-0 mt-auto max-h-[85dvh] w-full max-w-md rounded-t-3xl bg-ground p-0 text-ink backdrop:bg-black/40"
      >
        <div className="flex flex-col gap-4 px-5 pb-8 pt-5" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 32px)' }}>
          <div className="flex items-center justify-between">
            <h2 id={`${inputId}-title`} className="m-0 flex items-center gap-2 font-display text-xl font-semibold">
              <SparkleIcon className="h-5 w-5 text-plum" />
              Ρώτα το ChatGPT
            </h2>
            <button type="button" onClick={close} className="h-11 px-2 text-sm font-semibold text-muted">
              Κλείσιμο
            </button>
          </div>

          {children}

          <div className="flex flex-col overflow-hidden rounded-2xl bg-white">
            {suggestions.map((s) => (
              <ChatGptLink
                key={s.label}
                prompt={s.prompt}
                onOpen={close}
                className="flex min-h-14 items-center justify-between gap-3 border-b border-[#EFECE8] px-4 py-3 text-[15px] font-medium text-ink no-underline last:border-b-0 hover:bg-plum-soft"
              >
                <span>{s.label}</span>
                <span aria-hidden="true" className="text-muted">
                  ↗
                </span>
              </ChatGptLink>
            ))}
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor={inputId} className="text-[13px] font-medium text-muted">
              Ή κάνε τη δική σου ερώτηση
            </label>
            <div className="flex gap-2">
              <input
                id={inputId}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={placeholder}
                className="h-12 min-w-0 flex-1 rounded-xl border border-[#DDD9D3] bg-white px-3.5 text-[15px] outline-none focus:border-plum"
              />
              {typed ? (
                <ChatGptLink
                  prompt={typed}
                  onOpen={close}
                  className="flex h-12 items-center rounded-xl bg-plum px-4 text-[15px] font-semibold text-white no-underline"
                >
                  Ρώτα
                </ChatGptLink>
              ) : (
                <span aria-disabled="true" className="flex h-12 items-center rounded-xl bg-plum/40 px-4 text-[15px] font-semibold text-white">
                  Ρώτα
                </span>
              )}
            </div>
          </div>

          <p className="m-0 text-xs leading-[17px] text-muted">
            Ανοίγει το ChatGPT με την ερώτηση συμπληρωμένη. Αντιγράφεται επίσης, για να την επικολλήσεις αν το πεδίο είναι
            κενό. Αν το ChatGPT δεν κοιτάξει τη γκαρνταρόμπα, γράψε @ και διάλεξε {CHATGPT_APP_NAME}.
          </p>
        </div>
      </dialog>
    </>
  )
}
