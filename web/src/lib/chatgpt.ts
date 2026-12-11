// Hand-offs to ChatGPT. Her ChatGPT plan does the thinking; the dress-ai MCP
// app (added in ChatGPT under that name) gives it the wardrobe.

export const CHATGPT_APP_NAME = (import.meta.env.VITE_CHATGPT_APP_NAME as string | undefined) ?? 'dress-ai'

export type Suggestion = { label: string; prompt: string }

/** Every question starts by pointing ChatGPT at the wardrobe app. */
export function withApp(question: string) {
  return `Χρησιμοποίησε την εφαρμογή γκαρνταρόμπας ${CHATGPT_APP_NAME}. ${question.trim()}`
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

const today = () => new Date().toLocaleDateString('el-GR', { weekday: 'long', day: 'numeric', month: 'long' })

export const wardrobeSuggestions = (): Suggestion[] => [
  {
    label: 'Τι να φορέσω σήμερα;',
    prompt: withApp(`Σήμερα είναι ${today()}. Δες τον καιρό εκεί που βρίσκομαι και πρότεινέ μου ένα σύνολο από τα δικά μου κομμάτια.`),
  },
  {
    label: 'Σετ για τους δυο μας',
    prompt: withApp('Πρότεινε ένα ταιριαστό σετ για τους δυο μας για το Σαββατοκύριακο, μόνο με κομμάτια που έχουμε.'),
  },
  {
    label: 'Ξεχασμένα κομμάτια',
    prompt: withApp('Ποια κομμάτια μου δεν έχω φορέσει εδώ και καιρό; Πρότεινε ένα σύνολο που φέρνει ένα από αυτά ξανά στο προσκήνιο.'),
  },
  {
    label: 'Τι είναι υπό δοκιμή;',
    prompt: withApp('Δείξε μου τα κομμάτια μου που είναι υπό δοκιμή και πρότεινε πώς να τα φορέσω αυτή την εβδομάδα για να αποφασίσω.'),
  },
]

export const pieceSuggestions = (piece: { id: string; name: string }): Suggestion[] => [
  {
    label: 'Ιδέες για σύνολα με αυτό',
    prompt: withApp(`Πρότεινε 3 σύνολα με το «${piece.name}» (id ${piece.id}). Μόνο με κομμάτια που έχουμε.`),
  },
  {
    label: 'Με τι ταιριάζει;',
    prompt: withApp(`Ποια από τα κομμάτια μας ταιριάζουν καλύτερα με το «${piece.name}» (id ${piece.id}) και γιατί;`),
  },
]

export const outfitsSuggestions = (): Suggestion[] => [
  {
    label: 'Φτιάξε 3 νέα σύνολα',
    prompt: withApp('Φτιάξε 3 νέα σύνολα από τη γκαρνταρόμπα μου για την επόμενη εβδομάδα και αποθήκευσέ τα.'),
  },
  {
    label: 'Σετ για ραντεβού',
    prompt: withApp('Φτιάξε ένα ταιριαστό σετ για ραντεβού για τους δυο μας και αποθήκευσέ το.'),
  },
]

export const outfitSuggestions = (outfit: { id: string; name: string }): Suggestion[] => [
  {
    label: 'Για βροχή και κρύο',
    prompt: withApp(`Προσάρμοσε το σύνολο «${outfit.name}» (id ${outfit.id}) για μια βροχερή, κρύα μέρα. Άλλαξε μόνο ό,τι χρειάζεται.`),
  },
  {
    label: 'Ταιριαστό για τον άλλον',
    prompt: withApp(
      `Πρότεινε ένα σύνολο για τον/την σύντροφό μου που ταιριάζει με το «${outfit.name}» (id ${outfit.id}) και αποθήκευσέ τα μαζί ως σετ.`,
    ),
  },
  {
    label: 'Πιο επίσημο',
    prompt: withApp(`Κάνε το «${outfit.name}» (id ${outfit.id}) λίγο πιο επίσημο για βραδινή έξοδο.`),
  },
]

/** For the week calendar; days are YYYY-MM-DD so ChatGPT gets them exactly right. */
export const calendarSuggestions = (monday: string, sunday: string, saturday: string): Suggestion[] => [
  {
    label: 'Σχεδίασε την εβδομάδα μου',
    prompt: withApp(
      `Σχεδίασε τα σύνολά μου για την εβδομάδα ${monday} έως ${sunday} και βάλ' τα στο ημερολόγιο. Δες πρώτα τι είναι ήδη προγραμματισμένο και τον καιρό εκεί που βρίσκομαι, και μην επαναλάβεις σύνολο.`,
    ),
  },
  {
    label: 'Συμπλήρωσε τις κενές μέρες',
    prompt: withApp(
      `Δες το ημερολόγιο για την εβδομάδα ${monday} έως ${sunday} και πρότεινε σύνολα μόνο για τις μέρες που δεν έχω ακόμη τίποτα. Βάλ' τα στο ημερολόγιο.`,
    ),
  },
  {
    label: 'Σετ για δύο το Σαββατοκύριακο',
    prompt: withApp(
      `Βάλε στο ημερολόγιο ταιριαστά σετ για τους δυο μας για το Σάββατο ${saturday} και την Κυριακή ${sunday}, μόνο με κομμάτια που έχουμε.`,
    ),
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
      ? `Αυτή είναι φωτογραφία του «${piece.name}» (id ${piece.id}). Έλεγξε τα στοιχεία του με βάση τη φωτογραφία και διόρθωσε ό,τι δεν ταιριάζει.`
      : `Αυτή είναι φωτογραφία του «${piece.name}» (id ${piece.id}). Συμπλήρωσε τα στοιχεία του από τη φωτογραφία.`,
  )
}
