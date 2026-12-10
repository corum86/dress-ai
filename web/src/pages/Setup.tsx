import { type FormEvent, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { ErrorNote, Field, PrimaryButton, Screen, Segmented } from '../components/ui'
import { useSession } from '../lib/session'
import { supabase } from '../lib/supabase'

// First run: create the shared wardrobe, or join the partner's with an invite code.
export default function Setup() {
  const { refresh, household } = useSession()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'create' | 'join'>('create')
  const [name, setName] = useState('Η γκαρνταρόμπα μας')
  const [code, setCode] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Already in a wardrobe (e.g. after a reload): nothing to set up.
  if (household) return <Navigate to="/" replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } =
      mode === 'create'
        ? await supabase.rpc('create_household', { household_name: name, my_display_name: displayName })
        : await supabase.rpc('join_household', { code, my_display_name: displayName })
    if (error) {
      setError(error.message)
      setBusy(false)
      return
    }
    await refresh()
    navigate('/', { replace: true })
  }

  return (
    <Screen>
      <form onSubmit={submit} className="flex flex-1 flex-col justify-center gap-5 px-6">
        <div className="flex flex-col gap-2">
          <h1 className="m-0 font-display text-3xl font-semibold tracking-tight">Στήσε τη γκαρνταρόμπα σας</h1>
          <p className="m-0 text-[15px] text-muted">
            Ο ένας τη δημιουργεί και ο άλλος μπαίνει με τον κωδικό πρόσκλησης από το Προφίλ.
          </p>
        </div>
        <Segmented
          label="Δημιουργία ή συμμετοχή"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'create', label: 'Δημιουργία' },
            { value: 'join', label: 'Συμμετοχή' },
          ]}
        />
        {mode === 'create' ? (
          <Field id="household" label="Όνομα γκαρνταρόμπας" required value={name} onChange={(e) => setName(e.target.value)} />
        ) : (
          <Field id="code" label="Κωδικός πρόσκλησης" required value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="off" />
        )}
        <Field
          id="display-name"
          label="Το όνομά σου στην εφαρμογή"
          placeholder="π.χ. Άννα ή Σέρτζιο"
          required
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
        />
        {error && <ErrorNote>{error}</ErrorNote>}
        <PrimaryButton type="submit" disabled={busy}>
          {mode === 'create' ? 'Δημιουργία' : 'Συμμετοχή'}
        </PrimaryButton>
      </form>
    </Screen>
  )
}
