import { useState } from 'react'
import { PageTitle, Screen, SecondaryButton } from '../components/ui'
import { useSession } from '../lib/session'
import { CHATGPT_APP_NAME } from '../lib/chatgpt'
import { MCP_URL, supabase } from '../lib/supabase'

// The plugin's page in ChatGPT, where its Refresh button is.
const PLUGIN_URL = 'https://chatgpt.com/plugins?search=Dress-ai'

export default function Profile() {
  const { household, members, me, session } = useSession()
  const [copied, setCopied] = useState<string | null>(null)

  async function copy(text: string, what: string) {
    await navigator.clipboard.writeText(text)
    setCopied(what)
    setTimeout(() => setCopied(null), 1500)
  }

  return (
    <Screen tabs>
      <div className="flex flex-col gap-5 px-5 pt-5 md:max-w-2xl">
        <PageTitle>Προφίλ</PageTitle>

        <section className="flex flex-col gap-1 rounded-2xl bg-white p-4 shadow-[var(--shadow-card)]">
          <span className="text-xs text-muted">Συνδεδεμένος/η ως</span>
          <span className="text-[15px] font-semibold">{me?.display_name}</span>
          <span className="text-sm text-muted">{session?.user.email}</span>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-[var(--shadow-card)]">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted">Γκαρνταρόμπα</span>
            <span className="text-[15px] font-semibold">{household?.name}</span>
            <span className="text-sm text-muted">{members.map((m) => m.display_name).join(' + ')}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col">
              <span className="text-xs text-muted">Κωδικός πρόσκλησης για τον/την σύντροφο</span>
              <span className="font-mono text-lg font-semibold tracking-wider">{household?.invite_code}</span>
            </div>
            <SecondaryButton type="button" onClick={() => household && copy(household.invite_code, 'code')} className="h-11 px-4 text-sm">
              {copied === 'code' ? 'Αντιγράφηκε' : 'Αντιγραφή'}
            </SecondaryButton>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl bg-plum-soft p-4">
          <span className="text-[15px] font-semibold text-plum">Σύνδεση με το ChatGPT</span>
          <p className="m-0 text-sm leading-[21px] text-[#3A3840]">
            Στο chatgpt.com άνοιξε Plugins, διάλεξε Add custom MCP server, δώσε το όνομα {CHATGPT_APP_NAME}, επικόλλησε
            αυτό το URL και επίλεξε OAuth. Το ChatGPT θα ανοίξει αυτή την εφαρμογή για να δώσεις την έγκρισή σου. Μετά,
            τα κουμπιά «Ρώτα το ChatGPT» ανοίγουν το ChatGPT με ερωτήσεις για τη γκαρνταρόμπα σας.
          </p>
          <code className="break-all rounded-xl bg-white px-3 py-2.5 text-[13px]">{MCP_URL}</code>
          <SecondaryButton type="button" onClick={() => copy(MCP_URL, 'url')} className="h-11 text-sm">
            {copied === 'url' ? 'Αντιγράφηκε' : 'Αντιγραφή URL'}
          </SecondaryButton>
        </section>

        <section aria-labelledby="refresh-plugin" className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-[var(--shadow-card)]">
          <h2 id="refresh-plugin" className="m-0 text-[15px] font-semibold">
            Ανανέωση του plugin στο ChatGPT
          </h2>
          <p className="m-0 text-sm leading-[21px] text-muted">
            Όταν αλλάζουν τα εργαλεία ή οι οδηγίες του {CHATGPT_APP_NAME}, το ChatGPT κρατά την παλιά έκδοση μέχρι να το
            ανανεώσεις. Ο καθένας από εσάς το κάνει στον δικό του λογαριασμό.
          </p>
          <ol className="m-0 flex list-decimal flex-col gap-1.5 pl-5 text-sm leading-[21px] text-[#3A3840]">
            <li>Άνοιξε το plugin στο ChatGPT (στον browser) με το κουμπί παρακάτω.</li>
            <li>Πάτα το {CHATGPT_APP_NAME} και μετά Manage, αν υπάρχει.</li>
            <li>Πάτα Refresh (ή Refresh tools) και έλεγξε ότι η λίστα εργαλείων ενημερώθηκε.</li>
            <li>Ξεκίνα νέα συζήτηση. Οι ανοιχτές συζητήσεις συνεχίζουν με την παλιά έκδοση.</li>
          </ol>
          <a
            href={PLUGIN_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-11 items-center justify-center gap-2 rounded-2xl border border-[#DDD9D3] bg-white text-sm font-semibold text-ink no-underline hover:bg-chip"
          >
            Άνοιγμα του plugin στο ChatGPT
            <span aria-hidden="true">↗</span>
          </a>
        </section>

        <SecondaryButton type="button" onClick={() => supabase.auth.signOut()}>
          Αποσύνδεση
        </SecondaryButton>
      </div>
    </Screen>
  )
}
