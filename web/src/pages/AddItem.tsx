import { type ChangeEvent, type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { CameraIcon } from '../components/Icons'
import { ErrorNote, Field, PrimaryButton, Screen, Segmented, TopBar } from '../components/ui'
import { CATEGORIES, STATUSES } from '../lib/constants'
import { CATEGORY_LABEL, STATUS_LABEL } from '../lib/labels'
import { shrinkImage } from '../lib/photos'
import { useSession } from '../lib/session'
import { BUCKET, supabase } from '../lib/supabase'

export default function AddItem() {
  const { household, members, session } = useSession()
  const navigate = useNavigate()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [category, setCategory] = useState<string>('tops')
  const [owner, setOwner] = useState<string>(session?.user.id ?? 'shared')
  const [status, setStatus] = useState<string>('keep')
  const [notes, setNotes] = useState('')
  const [progress, setProgress] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!household) return
    setError(null)
    setProgress('Αποθήκευση…')
    const { data: item, error } = await supabase
      .from('items')
      .insert({
        household_id: household.id,
        name,
        category,
        status,
        notes: notes.trim() || null,
        owner_id: owner === 'shared' ? null : owner,
      })
      .select('id')
      .single()
    if (error) {
      setError(error.message)
      setProgress(null)
      return
    }
    if (file) {
      setProgress('Ανέβασμα φωτογραφίας…')
      try {
        const blob = await shrinkImage(file)
        const path = `${household.id}/${item.id}.jpg`
        const { error: upError } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: true })
        if (upError) throw upError
        await supabase.from('items').update({ photo_path: path }).eq('id', item.id)
      } catch (err) {
        setError((err as Error).message)
      }
    }
    navigate(`/items/${item.id}`, { replace: true })
  }

  return (
    <Screen>
      <TopBar title="Νέο κομμάτι" back="/" />
      <form onSubmit={save} className="detail-grid flex flex-col gap-5 px-5">
        <label className="relative flex h-72 cursor-pointer lg:h-[34rem] flex-col items-center justify-center gap-2 overflow-hidden rounded-3xl border border-dashed border-[#D6D2CB] bg-white text-muted">
          {preview ? (
            <img src={preview} alt="Το νέο κομμάτι" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <>
              <CameraIcon className="h-8 w-8" />
              <span className="text-[15px] font-medium">Βγάλε ή διάλεξε φωτογραφία</span>
            </>
          )}
          <input type="file" accept="image/*" capture="environment" onChange={pick} className="sr-only" />
        </label>
        <Field id="name" label="Όνομα" placeholder="π.χ. Λινό πουκάμισο Κυριακής" required value={name} onChange={(e) => setName(e.target.value)} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="category" className="text-[13px] font-medium text-muted">
            Κατηγορία
          </label>
          <select
            id="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-13 rounded-xl border border-[#DDD9D3] bg-white px-3 text-base"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-muted">Ποιανού είναι;</span>
          <Segmented
            label="Κάτοχος"
            value={owner}
            onChange={setOwner}
            options={[...members.map((m) => ({ value: m.user_id, label: m.display_name })), { value: 'shared', label: 'Κοινό' }]}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="status" className="text-[13px] font-medium text-muted">
            Κατάσταση
          </label>
          <select
            id="status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-13 rounded-xl border border-[#DDD9D3] bg-white px-3 text-base"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <Field id="notes" label="Σημείωση (προαιρετικά)" placeholder="π.χ. Όχι για τη δουλειά." value={notes} onChange={(e) => setNotes(e.target.value)} />
        {error && <ErrorNote>{error}</ErrorNote>}
        <PrimaryButton type="submit" disabled={!!progress}>
          {progress ?? 'Αποθήκευση'}
        </PrimaryButton>
      </form>
    </Screen>
  )
}
