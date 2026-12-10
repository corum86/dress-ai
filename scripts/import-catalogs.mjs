// Imports Άννα's and Σέρτζιο's printed catalogues (import/catalogs) into the app.
//
//   npm run import:catalogs -- --anna anna@example.com --sergio you@example.com
//
// Needs SUPABASE_URL and SUPABASE_SECRET_KEY in the .env file next to package.json
// (Supabase dashboard → Project Settings → API Keys → secret key). The secret key
// bypasses row-level security, so it stays on this computer: never in web/.
//
// Both people must have signed in to the app once and be in the same wardrobe
// (one creates it, the other joins with the invite code).
//
// Options:
//   --dry-run   check the data and photos without touching Supabase
//   --update    also overwrite name, status, notes, category and colours of pieces
//               imported before (default: existing pieces are left as they are)
import { readFile, access } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dir = path.join(root, 'import', 'catalogs')

const { values: args } = parseArgs({
  options: {
    anna: { type: 'string' },
    sergio: { type: 'string' },
    'dry-run': { type: 'boolean', default: false },
    update: { type: 'boolean', default: false },
    bucket: { type: 'string', default: process.env.STORAGE_BUCKET ?? 'dress-ai-bkt' },
  },
})

// Pieces that belong together in the catalogues become saved outfits.
const SETS = [
  { owner: 'anna', name: 'Σετ Νο 38 + Νο 39', codes: ['Νο 38', 'Νο 39'] },
  { owner: 'sergio', name: 'Κοστούμι Κ1', codes: ['Σ1', 'Π15'] },
]

const { items } = JSON.parse(await readFile(path.join(dir, 'catalog.json'), 'utf8'))

function summary() {
  const count = (key, owner) =>
    Object.entries(
      items.filter((i) => i.owner === owner).reduce((acc, i) => ({ ...acc, [i[key]]: (acc[i[key]] ?? 0) + 1 }), {}),
    )
      .map(([k, v]) => `${k} ${v}`)
      .join(', ')
  for (const owner of ['anna', 'sergio']) {
    const n = items.filter((i) => i.owner === owner).length
    console.log(`${owner}: ${n} pieces`)
    console.log(`  categories: ${count('category', owner)}`)
    console.log(`  status:     ${count('status', owner)}`)
  }
}

async function checkPhotos() {
  const missing = []
  for (const i of items) {
    if (!i.photo) continue
    try {
      await access(path.join(dir, 'photos', i.photo))
    } catch {
      missing.push(i.photo)
    }
  }
  return missing
}

summary()
const missing = await checkPhotos()
if (missing.length) {
  console.error(`Missing photo files: ${missing.join(', ')}`)
  process.exit(1)
}
console.log(`Photos: ${items.filter((i) => i.photo).length} found, ${items.filter((i) => !i.photo).length} pieces without a photo`)

if (args['dry-run']) {
  console.log('\nDry run: nothing was written.')
  process.exit(0)
}

if (!args.anna || !args.sergio) {
  console.error('\nGive both emails: --anna <email> --sergio <email>')
  process.exit(1)
}
const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SECRET_KEY
if (!url || !key) {
  console.error('\nSet SUPABASE_URL and SUPABASE_SECRET_KEY in .env (see .env.example)')
  process.exit(1)
}

const { createClient } = await import('@supabase/supabase-js')
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

// ------------------------------------------------------------------ people
async function findUser(email) {
  const wanted = email.trim().toLowerCase()
  for (let page = 1; page < 50; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw new Error(`Could not list users: ${error.message}`)
    const user = data.users.find((u) => u.email?.toLowerCase() === wanted)
    if (user) return user.id
    if (data.users.length < 1000) break
  }
  throw new Error(`No account for ${email}. Sign up in the app first.`)
}

const owners = { anna: await findUser(args.anna), sergio: await findUser(args.sergio) }

const { data: memberships, error: mError } = await db
  .from('household_members')
  .select('household_id, user_id')
  .in('user_id', Object.values(owners))
if (mError) throw new Error(mError.message)
const householdOf = (id) => memberships.find((m) => m.user_id === id)?.household_id
for (const [who, id] of Object.entries(owners)) {
  if (!householdOf(id)) throw new Error(`${who} is not in a wardrobe yet: sign in to the app and create or join one.`)
}
const householdId = householdOf(owners.anna)
if (householdOf(owners.sergio) !== householdId) {
  throw new Error('Άννα and Σέρτζιο are in different wardrobes. One of you should join the other with the invite code.')
}

// ------------------------------------------------------------------ pieces
const { data: existing, error: eError } = await db
  .from('items')
  .select('id, owner_id, catalog_code, photo_path')
  .eq('household_id', householdId)
  .not('catalog_code', 'is', null)
if (eError) throw new Error(eError.message)
const keyOf = (ownerId, code) => `${ownerId}|${code}`
const byKey = new Map(existing.map((e) => [keyOf(e.owner_id, e.catalog_code), e]))

const fields = (i) => ({
  name: i.name,
  category: i.category,
  colours: i.colours,
  status: i.status,
  notes: i.notes,
  section: i.section,
})

const toInsert = []
let updated = 0
let skipped = 0
for (const i of items) {
  const ownerId = owners[i.owner]
  const found = byKey.get(keyOf(ownerId, i.catalog_code))
  if (!found) {
    toInsert.push({ household_id: householdId, owner_id: ownerId, catalog_code: i.catalog_code, ...fields(i) })
  } else if (args.update) {
    const { error } = await db.from('items').update(fields(i)).eq('id', found.id)
    if (error) throw new Error(`${i.catalog_code}: ${error.message}`)
    updated++
  } else {
    skipped++
  }
}

for (let n = 0; n < toInsert.length; n += 50) {
  const { data, error } = await db
    .from('items')
    .insert(toInsert.slice(n, n + 50))
    .select('id, owner_id, catalog_code, photo_path')
  if (error) throw new Error(`Insert failed: ${error.message}`)
  for (const row of data) byKey.set(keyOf(row.owner_id, row.catalog_code), row)
  process.stdout.write(`\rAdded ${Math.min(n + 50, toInsert.length)} / ${toInsert.length} pieces`)
}
if (toInsert.length) process.stdout.write('\n')

// ------------------------------------------------------------------ photos
const needPhoto = items
  .filter((i) => i.photo)
  .map((i) => ({ i, row: byKey.get(keyOf(owners[i.owner], i.catalog_code)) }))
  .filter(({ row }) => row && !row.photo_path)

let done = 0
async function upload({ i, row }) {
  const bytes = await readFile(path.join(dir, 'photos', i.photo))
  const photoPath = `${householdId}/${row.id}.jpg`
  const { error } = await db.storage.from(args.bucket).upload(photoPath, bytes, { contentType: 'image/jpeg', upsert: true })
  if (error) throw new Error(`Photo ${i.photo}: ${error.message}`)
  const { error: uError } = await db.from('items').update({ photo_path: photoPath }).eq('id', row.id)
  if (uError) throw new Error(`Photo ${i.photo}: ${uError.message}`)
  done++
  process.stdout.write(`\rUploaded ${done} / ${needPhoto.length} photos`)
}
const queue = [...needPhoto]
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (queue.length) await upload(queue.shift())
  }),
)
if (needPhoto.length) process.stdout.write('\n')

// ------------------------------------------------------------------ sets
let sets = 0
for (const set of SETS) {
  const { data: there } = await db.from('outfits').select('id').eq('household_id', householdId).eq('name', set.name)
  if (there?.length) continue
  const rows = set.codes.map((code) => byKey.get(keyOf(owners[set.owner], code))).filter(Boolean)
  if (rows.length !== set.codes.length) continue
  const { data: outfit, error } = await db
    .from('outfits')
    .insert({ household_id: householdId, name: set.name, kind: 'personal', created_by: 'user', note: 'Σετ από τον κατάλογο.' })
    .select('id')
    .single()
  if (error) throw new Error(`${set.name}: ${error.message}`)
  const { error: lError } = await db
    .from('outfit_items')
    .insert(rows.map((r, position) => ({ outfit_id: outfit.id, item_id: r.id, position })))
  if (lError) throw new Error(`${set.name}: ${lError.message}`)
  sets++
}

console.log(
  `\nDone: ${toInsert.length} added, ${updated} updated, ${skipped} already there, ${needPhoto.length} photos uploaded, ${sets} sets saved as outfits.`,
)
