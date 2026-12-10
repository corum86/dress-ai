import { useState } from 'react'
import { PageTitle, Screen, SecondaryButton } from '../components/ui'
import { useSession } from '../lib/session'
import { CHATGPT_APP_NAME } from '../lib/chatgpt'
import { MCP_URL, supabase } from '../lib/supabase'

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
      <div className="flex flex-col gap-5 px-5 pt-5">
        <PageTitle>Profile</PageTitle>

        <section className="flex flex-col gap-1 rounded-2xl bg-white p-4">
          <span className="text-xs text-muted">Signed in as</span>
          <span className="text-[15px] font-semibold">{me?.display_name}</span>
          <span className="text-sm text-muted">{session?.user.email}</span>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl bg-white p-4">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted">Wardrobe</span>
            <span className="text-[15px] font-semibold">{household?.name}</span>
            <span className="text-sm text-muted">{members.map((m) => m.display_name).join(' + ')}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col">
              <span className="text-xs text-muted">Invite code for your partner</span>
              <span className="font-mono text-lg font-semibold tracking-wider">{household?.invite_code}</span>
            </div>
            <SecondaryButton type="button" onClick={() => household && copy(household.invite_code, 'code')} className="h-11 px-4 text-sm">
              {copied === 'code' ? 'Copied' : 'Copy'}
            </SecondaryButton>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl bg-plum-soft p-4">
          <span className="text-[15px] font-semibold text-plum">Connect ChatGPT</span>
          <p className="m-0 text-sm leading-[21px] text-[#3A3840]">
            On chatgpt.com, open Plugins, choose Add custom MCP server, name it {CHATGPT_APP_NAME}, paste this URL and
            pick OAuth. ChatGPT will open this app to ask for your OK. After that, the Ask ChatGPT buttons in the app
            open ChatGPT with questions about your wardrobe.
          </p>
          <code className="break-all rounded-xl bg-white px-3 py-2.5 text-[13px]">{MCP_URL}</code>
          <SecondaryButton type="button" onClick={() => copy(MCP_URL, 'url')} className="h-11 text-sm">
            {copied === 'url' ? 'Copied' : 'Copy URL'}
          </SecondaryButton>
        </section>

        <SecondaryButton type="button" onClick={() => supabase.auth.signOut()}>
          Sign out
        </SecondaryButton>
      </div>
    </Screen>
  )
}
