import { type FormEvent, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { Brand, ErrorNote, Field, PrimaryButton, Screen } from '../components/ui'
import { safeNext, useSession } from '../lib/session'
import { supabase } from '../lib/supabase'

export default function Login() {
  const { session } = useSession()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const next = safeNext(params.get('next'))
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Already signed in (e.g. coming back from the consent screen): go on.
  if (session) return <Navigate to={next} replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    if (mode === 'sign-in') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(error.message)
      else navigate(next, { replace: true })
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/login?next=${encodeURIComponent(next)}` },
      })
      if (error) setError(error.message)
      else if (!data.session) setNotice('Δες το email σου για να επιβεβαιώσεις τον λογαριασμό και μετά συνδέσου.')
      else navigate(next, { replace: true })
    }
    setBusy(false)
  }

  return (
    <Screen>
      <form onSubmit={submit} className="flex flex-1 flex-col justify-center gap-5 px-6">
        <div className="flex flex-col gap-2">
          <h1 className="m-0 text-[44px] leading-none">
            <Brand />
          </h1>
          <p className="m-0 text-[15px] text-muted">
            {mode === 'sign-in' ? 'Συνδέσου στην κοινή σας γκαρνταρόμπα.' : 'Δημιούργησε τον λογαριασμό σου.'}
          </p>
        </div>
        <Field id="email" label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field
          id="password"
          label="Κωδικός"
          type="password"
          autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
          minLength={8}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <ErrorNote>{error}</ErrorNote>}
        {notice && <p className="m-0 text-sm text-muted">{notice}</p>}
        <PrimaryButton type="submit" disabled={busy}>
          {mode === 'sign-in' ? 'Σύνδεση' : 'Δημιουργία λογαριασμού'}
        </PrimaryButton>
        <button
          type="button"
          onClick={() => setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')}
          className="h-11 text-sm font-semibold text-plum"
        >
          {mode === 'sign-in' ? 'Πρώτη φορά εδώ; Δημιούργησε λογαριασμό' : 'Έχεις ήδη λογαριασμό; Σύνδεση'}
        </button>
      </form>
    </Screen>
  )
}
