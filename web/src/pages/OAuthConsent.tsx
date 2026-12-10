import type { OAuthAuthorizationDetails } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { Navigate, useLocation, useSearchParams } from 'react-router'
import { ErrorNote, Loading, PrimaryButton, Screen, SecondaryButton } from '../components/ui'
import { useSession } from '../lib/session'
import { supabase } from '../lib/supabase'

// Supabase Auth sends ChatGPT's sign-in here with ?authorization_id=...
// The signed-in person approves or denies; Supabase then redirects back to ChatGPT.
export default function OAuthConsent() {
  const { session, loading } = useSession()
  const [params] = useSearchParams()
  const location = useLocation()
  const authorizationId = params.get('authorization_id')
  const [details, setDetails] = useState<OAuthAuthorizationDetails | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!session || !authorizationId) return
    supabase.auth.oauth.getAuthorizationDetails(authorizationId).then(({ data, error }) => {
      if (error) return setError(error.message)
      if (!data) return setError('Δεν βρέθηκε αυτό το αίτημα σύνδεσης.')
      // Already approved before: go straight back to the client.
      if ('redirect_url' in data) {
        window.location.assign(data.redirect_url)
        return
      }
      setDetails(data)
    })
  }, [session, authorizationId])

  if (loading) return <Loading />
  if (!session) {
    const next = location.pathname + location.search
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />
  }
  if (!authorizationId) {
    return (
      <Screen>
        <div className="p-6">
          <ErrorNote>Λείπει το authorization_id από αυτόν τον σύνδεσμο.</ErrorNote>
        </div>
      </Screen>
    )
  }

  async function decide(approve: boolean) {
    if (!authorizationId) return
    setBusy(true)
    // Redirects the browser back to the client on success.
    const { error } = approve
      ? await supabase.auth.oauth.approveAuthorization(authorizationId)
      : await supabase.auth.oauth.denyAuthorization(authorizationId)
    if (error) {
      setError(error.message)
      setBusy(false)
    }
  }

  const scopes = details?.scope.split(' ').filter(Boolean) ?? []

  return (
    <Screen>
      <div className="flex flex-1 flex-col justify-center gap-6 px-6">
        {!details && !error && <Loading />}
        {error && <ErrorNote>{error}</ErrorNote>}
        {details && (
          <>
            <div className="flex flex-col gap-2">
              <h1 className="m-0 font-display text-3xl font-semibold tracking-tight">
                Σύνδεση με {details.client.name || 'αυτή την εφαρμογή'};
              </h1>
              <p className="m-0 text-[15px] leading-6 text-muted">
                {details.client.name || 'Η εφαρμογή'} θα μπορεί να διαβάζει τη γκαρνταρόμπα και τα σύνολά σας, και να
                τα αποθηκεύει ή να τα μετονομάζει, ως <strong className="text-ink">{details.user.email}</strong>.
              </p>
            </div>
            <div className="flex flex-col gap-1 rounded-2xl bg-white p-4 text-sm">
              <span className="text-muted">Επιστροφή σε</span>
              <span className="break-all font-medium">{details.redirect_uri}</span>
              {scopes.length > 0 && (
                <>
                  <span className="mt-2 text-muted">Ζητούμενη πρόσβαση</span>
                  <span className="font-medium">{scopes.join(', ')}</span>
                </>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <SecondaryButton type="button" disabled={busy} onClick={() => decide(false)}>
                Άρνηση
              </SecondaryButton>
              <PrimaryButton type="button" disabled={busy} onClick={() => decide(true)}>
                Αποδοχή
              </PrimaryButton>
            </div>
          </>
        )}
      </div>
    </Screen>
  )
}
