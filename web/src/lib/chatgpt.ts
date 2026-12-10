// Hand-offs to ChatGPT. Her ChatGPT plan does the thinking; the dress-ai MCP
// app (added in ChatGPT under that name) gives it the wardrobe.

export const CHATGPT_APP_NAME = (import.meta.env.VITE_CHATGPT_APP_NAME as string | undefined) ?? 'dress-ai'

export type Suggestion = { label: string; prompt: string }

/** Every question starts by pointing ChatGPT at the wardrobe app. */
export function withApp(question: string) {
  return `Use my ${CHATGPT_APP_NAME} wardrobe app. ${question.trim()}`
}

// chatgpt.com/?q= fills the question in. It is not an official API, so the
// question is also copied to the clipboard as a fallback.
export function chatGptUrl(prompt: string) {
  return `https://chatgpt.com/?q=${encodeURIComponent(prompt)}`
}

/** Copy without waiting, so the caller can still open a link or the share sheet in the same tap. */
export function copyQuietly(text: string): boolean {
  try {
    if (!navigator.clipboard || !window.isSecureContext) return false
    navigator.clipboard.writeText(text).catch(() => {})
    return true
  } catch {
    return false
  }
}

const today = () => new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

export const wardrobeSuggestions = (): Suggestion[] => [
  {
    label: 'What should I wear today?',
    prompt: withApp(`It's ${today()}. Look up today's weather where I am and suggest an outfit from my own pieces.`),
  },
  {
    label: 'Plan a couple set',
    prompt: withApp('Suggest a couple set for the two of us for this weekend, using only pieces we own.'),
  },
  {
    label: 'Forgotten pieces',
    prompt: withApp("Which of my pieces haven't been worn in a long time? Suggest an outfit that brings one back."),
  },
]

export const pieceSuggestions = (piece: { id: string; name: string }): Suggestion[] => [
  {
    label: 'Outfit ideas with this piece',
    prompt: withApp(`Suggest 3 outfits built around my "${piece.name}" (piece id ${piece.id}). Use only pieces we own.`),
  },
  {
    label: 'What goes with it?',
    prompt: withApp(`Which of our pieces go best with "${piece.name}" (piece id ${piece.id}), and why?`),
  },
]

export const outfitsSuggestions = (): Suggestion[] => [
  {
    label: 'Create 3 new outfits',
    prompt: withApp('Create 3 new outfits from my wardrobe for the coming week, then save them.'),
  },
  {
    label: 'Date-night couple set',
    prompt: withApp('Put together a date-night couple set for the two of us, then save it.'),
  },
]

export const outfitSuggestions = (outfit: { id: string; name: string }): Suggestion[] => [
  {
    label: 'Make it work for rain',
    prompt: withApp(`Adapt my outfit "${outfit.name}" (outfit id ${outfit.id}) for a rainy, cold day. Swap only what you must.`),
  },
  {
    label: 'Make a matching look',
    prompt: withApp(
      `Suggest a matching outfit for my partner that goes with "${outfit.name}" (outfit id ${outfit.id}), and save both as a couple set.`,
    ),
  },
  {
    label: 'Dress it up',
    prompt: withApp(`Make "${outfit.name}" (outfit id ${outfit.id}) a little dressier for dinner out.`),
  },
]

/** Free-text question with the screen's context in front of it. */
export function freeQuestion(text: string, context?: string) {
  return withApp(context ? `${context} ${text}` : text)
}

/** Message sent along with a shared photo. */
export function photoMessage(piece: { id: string; name: string }, hasDetails: boolean) {
  return withApp(
    hasDetails
      ? `Here is a photo of my "${piece.name}" (piece id ${piece.id}). Check its details against the photo and correct anything that's off.`
      : `Here is a photo of my "${piece.name}" (piece id ${piece.id}). Fill in its details from the photo and save the photo with it.`,
  )
}
