import { McpServer } from '@modelcontextprotocol/server'
import type { SupabaseContext } from '@supabase/server'
import { z } from 'zod'
import { CATEGORIES, FORMALITIES, SEASONS, STATUSES } from '../_shared/constants.ts'
import type { Database } from '../_shared/database.types.ts'
import { matchScore, queryTokens, searchIndex } from '../_shared/search.ts'

type Client = SupabaseContext<Database>['supabase']

const BUCKET = Deno.env.get('STORAGE_BUCKET') ?? 'dress-ai-bkt'

const INSTRUCTIONS = `This server is a shared wardrobe for a couple, Άννα and Σέρτζιο: every piece of clothing, shoe, bag and piece of jewellery they own, and the outfits they have saved.

Language: they speak Greek. Reply in Greek, and write everything you save (names, descriptions, colours, tags, notes, outfit names) in Greek. Colours are lowercase Greek words in the neuter, e.g. "μαύρο", "σκούρο μπλε", "εκρού".

Catalogue numbers and status:
- Most pieces come from printed catalogues and keep their number: Άννα's are "Νο 25" style, Σέρτζιο's are codes like "Π1", "ΠΚ3", "Τ8". When the user mentions a number, look it up with search_items(code).
- status: keep (κρατάμε / μένει), trial (υπό δοκιμή), casual (μόνο σπίτι / χαλαρά), repair (επισκευή / καθαρισμός), out (μαζεμένο προσωρινά), memento (ενθύμιο), confirm (εκκρεμεί επιβεβαίωση), leaving (προτείνεται να φύγει).
- Only pieces in rotation (keep, trial, casual) go into outfits. search_items returns only those unless include_all is true. Never put a memento, a piece to confirm, out, in repair or leaving into an outfit unless the user asks for that piece.
- Respect the notes on a piece (e.g. "Όχι για τη δουλειά.", "Όχι για δυνατό αέρα.", "Εποχιακό, Χριστούγεννα.").
- Mementos and gifts carry personal meaning; mention their story kindly if relevant.

- Each piece has an owner: "me" is the person you are talking to, "partner" is the other person, "shared" belongs to both.
- Pieces carry a written description (colour, material, season, formality, fit). Reason over those fields; photos are only for display.
- Whose clothes: by default you dress the person you are talking to. search_items returns their own pieces plus shared ones unless you pass owner. Use the partner's pieces only when the user asks about the partner (e.g. "τι να φορέσει η Άννα;") or for a couple set; then pass owner "partner" or "any".
- To suggest outfits, call search_items first and only use pieces that exist. Refer to pieces by their names.
- Save an outfit with create_outfit only when the user asks you to save or create it. Give it a short, memorable name.

Links to the DressAI app (so they can tap through on the phone):
- Results carry app_url for each piece and outfit. Every time you name a piece or a saved outfit in your reply, write it as a Markdown link to its own app_url, e.g. [Σκούρο μπλε τζιν wide-leg (Νο 1)](app_url). Never link a piece to the app's home page, and never add your own query parameters to these links.
- For every combination you suggest that is not saved, call make_look_link with its pieces and end that suggestion with a link like [Δες το σύνολο στο DressAI](url). From there they can save it with one tap.
- If a result has no app_url, do not invent links.
- A couple set is an outfit with pieces from both people, meant to be worn together.

Adding and describing pieces from photos:
- When the user sends a photo of a new piece and asks to add it, look at it closely and call add_item with the photo attached and every detail filled in. Check with search_items first that it is not already in the wardrobe.
- When the user sends a photo of a piece that is already in the wardrobe (for example one added in the app without details), call update_item_details with its id, the details, and the photo if it has none yet.
- Colours are plain lowercase words, main colour first. Seasons are spring, summer, autumn, winter. The description is two sentences a stylist would write: what the piece is, and what it pairs well with.
- If the user does not give a name, suggest a short, memorable one (e.g. "Sunday Linen Shirt") and use it.

Weekly outfit calendar (the "Εβδομάδα" tab in the app):
- get_calendar shows what is planned for a week (Monday to Sunday by default, this week if no date is given). Check it before planning so you do not repeat outfits or overwrite plans the user made.
- When the user asks you to plan their week (or some days), call plan_outfits once with one entry per day. Each entry uses a saved outfit_id, or item_ids for a new combination (it is saved as an outfit automatically; give it a name). Planning a day again for the same person replaces what was there.
- Each day has one plan per person ("me", "partner") and one for both ("both", a couple set). Plan only for the person you are talking to unless they ask for the partner or for both.
- Vary the outfits across the week, match each day's occasion and weather when the user gives them (or you can look them up), and put the reason in note, e.g. "Βροχή, 12°C · γραφείο".
- Dates are YYYY-MM-DD in the user's local time; get_calendar tells you today's date and time zone. After planning, link the week with calendar_url, e.g. [Δες την εβδομάδα στο DressAI](calendar_url).
- remove_from_calendar clears a day for one person.`

// Public address of the DressAI web app (secret APP_URL), used for links in replies.
const APP_URL = Deno.env.get('APP_URL')?.replace(/\/+$/, '') || null

const itemUrl = (id: string) => (APP_URL ? `${APP_URL}/items/${id}` : null)
const outfitUrl = (id: string) => (APP_URL ? `${APP_URL}/outfits/${id}` : null)
function lookUrl(ids: string[], title?: string) {
  if (!APP_URL) return null
  const q = new URLSearchParams({ items: ids.join(',') })
  if (title) q.set('title', title)
  return `${APP_URL}/look?${q}`
}
const calendarUrl = (week: string) => (APP_URL ? `${APP_URL}/calendar?week=${week}` : null)

// ---------------------------------------------------------------- calendar dates
// Calendar days are plain dates (YYYY-MM-DD). "Today" is in the asker's time
// zone, which the app saves from their device (household_members.time_zone);
// the Edge Function itself runs in UTC. Fallback: secret APP_TIME_ZONE, then UTC.
const FALLBACK_TIME_ZONE = Deno.env.get('APP_TIME_ZONE') || 'UTC'

function validZone(zone: string | null | undefined) {
  if (!zone) return null
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: zone })
    return zone
  } catch {
    return null
  }
}
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), 'Not a real date')

const todayIn = (zone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date())
const toUtc = (day: string) => new Date(`${day}T00:00:00Z`)
const addDays = (day: string, n: number) => {
  const d = toUtc(day)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
/** The Monday of the week the day falls in. */
const mondayOf = (day: string) => addDays(day, -((toUtc(day).getUTCDay() + 6) % 7))
const weekdayEl = (day: string) => toUtc(day).toLocaleDateString('el-GR', { weekday: 'long', timeZone: 'UTC' })

// Adds app_url to every piece (has category) and outfit (has kind) in a result.
function withLinks(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withLinks)
  if (!value || typeof value !== 'object') return value
  const obj = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withLinks(v)]))
  if (typeof obj.id === 'string' && APP_URL) {
    if ('kind' in obj) obj.app_url = outfitUrl(obj.id)
    else if ('category' in obj) obj.app_url = itemUrl(obj.id)
  }
  return obj
}

const ok = (data: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(withLinks(data), null, 2) }] })

const fail = (message: string) => ({ content: [{ type: 'text' as const, text: message }], isError: true })

// A file the user attached in ChatGPT, handed to the tool through openai/fileParams.
// download_url and file_id are always sent; mime_type and file_name may be missing.
const chatFile = z
  .object({
    download_url: z.string().url(),
    file_id: z.string(),
    mime_type: z.string().optional(),
    file_name: z.string().optional(),
  })
  .describe('The photo the user sent in this conversation')

const MAX_PHOTO_BYTES = 15 * 1024 * 1024
const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

// Fields ChatGPT fills in from the photo; shared by add_item and update_item_details.
const details = {
  category: z.enum(CATEGORIES),
  colours: z.array(z.string()).max(6).describe('Plain lowercase colour words, main colour first'),
  material: z.string().max(60).describe('Best guess, e.g. "linen", "denim", "merino wool"'),
  seasons: z.array(z.enum(SEASONS)).max(4),
  formality: z.enum(FORMALITIES),
  fit: z.string().max(40).describe('e.g. "relaxed", "slim", "oversized"'),
  tags: z.array(z.string()).max(6).describe('2-5 short lowercase tags, e.g. "button-up", "layering"'),
  description: z.string().max(600).describe('Two sentences in Greek: what it is, and what it pairs well with'),
}

// Catalogue numbers: Άννα's are "Νο 25" (Greek Nu + omicron); accept "No 25", "νο25" or "25".
function normaliseCode(code: string) {
  const c = code.trim()
  const num = c.match(/^(?:[νnΝN][οoΟO]\.?\s*)?(\d+)$/u)
  if (num) return `Νο ${num[1]}`
  return c.toUpperCase()
}

export function buildServer(supabase: Client, userId: string) {
  const server = new McpServer({ name: 'dress-ai', version: '0.1.0' }, { instructions: INSTRUCTIONS })

  async function members() {
    const { data, error } = await supabase.from('household_members').select('household_id, user_id, display_name, time_zone')
    if (error) throw new Error(error.message)
    return data
  }

  type Members = Awaited<ReturnType<typeof members>>

  function owner(ownerId: string | null, ms: Members) {
    if (!ownerId) return 'shared'
    if (ownerId === userId) return 'me'
    return ms.find((m) => m.user_id === ownerId)?.display_name ?? 'partner'
  }

  const outfitSelect =
    'id, name, kind, occasion, note, created_by, is_favourite, last_worn_on, outfit_items(position, items(id, catalog_code, name, category, status, owner_id))'

  // ---------------------------------------------------------------- read tools

  server.registerTool(
    'search_items',
    {
      title: 'Search the wardrobe',
      description:
        'Find pieces of clothing by owner, category, colour, season or free text. Returns each piece with its written description. Call with no arguments to list everything.',
      inputSchema: z.object({
        text: z
          .string()
          .optional()
          .describe(
            'Words to look for in the name, colours, tags, material, description or notes. Every word must match; typos, case and accents are tolerated. Best matches come first.',
          ),
        code: z.string().optional().describe('Catalogue number, e.g. "Νο 25", "25" or "Π1"'),
        status: z.enum(STATUSES).optional().describe('Only pieces with this status'),
        include_all: z
          .boolean()
          .optional()
          .describe('Also return pieces out of rotation (mementos, repair, to confirm, leaving). Default false'),
        owner: z
          .enum(['mine', 'me', 'partner', 'shared', 'any'])
          .optional()
          .describe(
            'Whose pieces. Default "mine": the user\'s own plus shared pieces. "me": only their own. "partner": the other person\'s. "any": both people (couple sets).',
          ),
        category: z.enum(CATEGORIES).optional(),
        colour: z.string().optional().describe('A colour word, e.g. "μπλε" (also finds "σκούρο μπλε"; case and accents are ignored)'),
        season: z.enum(SEASONS).optional(),
        limit: z.number().int().min(1).max(400).optional().describe('Default 300'),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ text, code, status, include_all, owner: whose, category, colour, season, limit }) => {
      const ms = await members()
      let q = supabase
        .from('items')
        .select(
          'id, catalog_code, name, category, section, status, notes, colours, material, seasons, formality, fit, tags, description, owner_id, last_worn_on',
        )
        .order('category')
        .order('name')
      // Text and colour are matched below (fuzzy, see _shared/search.ts), so the limit comes after them.
      const words = queryTokens(text ?? '')
      const shade = queryTokens(colour ?? '')
      q = q.limit(words.length || shade.length ? 2000 : (limit ?? 300))
      if (code) q = q.eq('catalog_code', normaliseCode(code))
      if (status) q = q.eq('status', status)
      else if (!include_all && !code) q = q.eq('in_rotation', true)
      if (category) q = q.eq('category', category)
      if (season) q = q.contains('seasons', [season])
      // A catalogue number is unique, so it finds the piece whoever owns it.
      if (whose === 'mine' || (!whose && !code)) q = q.or(`owner_id.eq.${userId},owner_id.is.null`)
      if (whose === 'me') q = q.eq('owner_id', userId)
      if (whose === 'shared') q = q.is('owner_id', null)
      if (whose === 'partner') q = q.neq('owner_id', userId)
      const { data, error } = await q
      if (error) return fail(error.message)
      const found = data
        .filter((i) => !shade.length || matchScore(searchIndex([{ value: i.colours }]), shade) > 0)
        .map((item) => ({
          item,
          score: words.length
            ? matchScore(
                searchIndex([
                  { value: item.catalog_code, weight: 3, code: true },
                  { value: item.name, weight: 3 },
                  { value: item.colours, weight: 2 },
                  { value: [...item.tags, item.material ?? '', item.section ?? ''], weight: 1.5 },
                  { value: [item.description ?? '', item.notes ?? ''] },
                ]),
                words,
              )
            : 0,
        }))
        .filter((r) => !words.length || r.score > 0)
        .sort((a, b) => b.score - a.score) // stable: equal scores keep category/name order
        .slice(0, limit ?? 300)
        .map((r) => r.item)
      return ok({
        pieces: found.map(({ owner_id, ...item }) => ({ ...item, owner: owner(owner_id, ms) })),
        how_to_reply: APP_URL
          ? 'Write every piece you mention as a Markdown link to its app_url, e.g. [Ανθρακί chino (Π6)](app_url). For each suggested combination that is not saved, call make_look_link and add [Δες το σύνολο στο DressAI](url).'
          : undefined,
      })
    },
  )

  server.registerTool(
    'get_item',
    {
      title: 'Get one piece',
      description: 'Full details of one piece, a temporary photo link, and the saved outfits it appears in.',
      inputSchema: z.object({ id: z.string().uuid() }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ id }) => {
      const ms = await members()
      const { data: item, error } = await supabase.from('items').select('*').eq('id', id).maybeSingle()
      if (error) return fail(error.message)
      if (!item) return fail(`No piece with id ${id}`)
      const { data: links } = await supabase.from('outfit_items').select('outfits(id, name, kind)').eq('item_id', id)
      let photo_url: string | null = null
      if (item.photo_path) {
        const { data } = await supabase.storage.from(BUCKET).createSignedUrl(item.photo_path, 3600)
        photo_url = data?.signedUrl ?? null
      }
      const { owner_id, household_id: _h, photo_path: _p, ...rest } = item
      return ok({ ...rest, owner: owner(owner_id, ms), photo_url, outfits: (links ?? []).map((l) => l.outfits) })
    },
  )

  server.registerTool(
    'list_outfits',
    {
      title: 'List saved outfits',
      description: 'Saved outfits and couple sets, with the pieces in each.',
      inputSchema: z.object({
        kind: z.enum(['personal', 'couple_set', 'any']).optional(),
        favourites_only: z.boolean().optional(),
        limit: z.number().int().min(1).max(200).optional().describe('Default 50'),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ kind, favourites_only, limit }) => {
      let q = supabase.from('outfits').select(outfitSelect).order('created_at', { ascending: false }).limit(limit ?? 50)
      if (kind && kind !== 'any') q = q.eq('kind', kind)
      if (favourites_only) q = q.eq('is_favourite', true)
      const { data, error } = await q
      if (error) return fail(error.message)
      return ok(data)
    },
  )

  server.registerTool(
    'get_outfit',
    {
      title: 'Get one outfit',
      description: 'One saved outfit with its pieces.',
      inputSchema: z.object({ id: z.string().uuid() }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ id }) => {
      const { data, error } = await supabase.from('outfits').select(outfitSelect).eq('id', id).maybeSingle()
      if (error) return fail(error.message)
      if (!data) return fail(`No outfit with id ${id}`)
      return ok(data)
    },
  )

  // --------------------------------------------------------------- write tools

  async function loadPieces(ids: string[]) {
    const unique = [...new Set(ids)]
    const { data, error } = await supabase.from('items').select('id, household_id, owner_id').in('id', unique)
    if (error) throw new Error(error.message)
    const missing = unique.filter((id) => !data.some((i) => i.id === id))
    if (missing.length) throw new Error(`Unknown piece ids: ${missing.join(', ')}`)
    const households = new Set(data.map((i) => i.household_id))
    if (households.size !== 1) throw new Error('All pieces must come from the same wardrobe')
    return { pieces: data, householdId: data[0].household_id, unique }
  }

  server.registerTool(
    'create_outfit',
    {
      title: 'Save an outfit',
      description:
        'Save a new outfit from existing pieces. Use only when the user asks to save or create it. Pieces from both people make a couple set.',
      inputSchema: z.object({
        name: z.string().min(1).max(80).describe('Short, memorable name, e.g. "Sunday Brunch"'),
        item_ids: z.array(z.string().uuid()).min(1).max(12),
        occasion: z.string().max(80).optional(),
        note: z.string().max(600).optional().describe('One or two sentences on why it works'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ name, item_ids, occasion, note }) => {
      let outfitId
      try {
        outfitId = (await insertOutfit({ name, item_ids, occasion, note })).id
      } catch (e) {
        return fail((e as Error).message)
      }
      const { data } = await supabase.from('outfits').select(outfitSelect).eq('id', outfitId).single()
      return ok(data)
    },
  )

  // Saves a new outfit from existing pieces; used by create_outfit and plan_outfits.
  async function insertOutfit(o: { name: string; item_ids: string[]; occasion?: string; note?: string }) {
    const loaded = await loadPieces(o.item_ids)
    const owners = new Set(loaded.pieces.map((p) => p.owner_id).filter(Boolean))
    const kind = owners.size > 1 ? 'couple_set' : 'personal'
    const { data: outfit, error } = await supabase
      .from('outfits')
      .insert({
        household_id: loaded.householdId,
        name: o.name,
        occasion: o.occasion ?? null,
        note: o.note ?? null,
        kind,
        created_by: 'chatgpt',
      })
      .select('id')
      .single()
    if (error) throw new Error(error.message)
    const rows = loaded.unique.map((item_id, position) => ({ outfit_id: outfit.id, item_id, position }))
    const { error: linkError } = await supabase.from('outfit_items').insert(rows)
    if (linkError) {
      await supabase.from('outfits').delete().eq('id', outfit.id)
      throw new Error(linkError.message)
    }
    return { id: outfit.id, kind, householdId: loaded.householdId }
  }

  server.registerTool(
    'rename_item',
    {
      title: 'Rename a piece',
      description: 'Give a piece of clothing a new name.',
      inputSchema: z.object({ id: z.string().uuid(), name: z.string().min(1).max(80) }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ id, name }) => {
      const { data, error } = await supabase.from('items').update({ name }).eq('id', id).select('id, name').maybeSingle()
      if (error) return fail(error.message)
      if (!data) return fail(`No piece with id ${id}`)
      return ok(data)
    },
  )

  server.registerTool(
    'rename_outfit',
    {
      title: 'Rename an outfit',
      description: 'Give a saved outfit a new name.',
      inputSchema: z.object({ id: z.string().uuid(), name: z.string().min(1).max(80) }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ id, name }) => {
      const { data, error } = await supabase.from('outfits').update({ name }).eq('id', id).select('id, name').maybeSingle()
      if (error) return fail(error.message)
      if (!data) return fail(`No outfit with id ${id}`)
      return ok(data)
    },
  )

  server.registerTool(
    'set_outfit_items',
    {
      title: 'Change the pieces in an outfit',
      description: 'Replace the pieces of a saved outfit with this list, in this order.',
      inputSchema: z.object({ id: z.string().uuid(), item_ids: z.array(z.string().uuid()).min(1).max(12) }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ id, item_ids }) => {
      const { data: outfit, error } = await supabase.from('outfits').select('id, household_id').eq('id', id).maybeSingle()
      if (error) return fail(error.message)
      if (!outfit) return fail(`No outfit with id ${id}`)
      let loaded
      try {
        loaded = await loadPieces(item_ids)
      } catch (e) {
        return fail((e as Error).message)
      }
      if (loaded.householdId !== outfit.household_id) return fail('Pieces must come from the same wardrobe as the outfit')
      const owners = new Set(loaded.pieces.map((p) => p.owner_id).filter(Boolean))
      const { error: delError } = await supabase.from('outfit_items').delete().eq('outfit_id', id)
      if (delError) return fail(delError.message)
      const rows = loaded.unique.map((item_id, position) => ({ outfit_id: id, item_id, position }))
      const { error: insError } = await supabase.from('outfit_items').insert(rows)
      if (insError) return fail(insError.message)
      await supabase.from('outfits').update({ kind: owners.size > 1 ? 'couple_set' : 'personal' }).eq('id', id)
      const { data } = await supabase.from('outfits').select(outfitSelect).eq('id', id).single()
      return ok(data)
    },
  )

  // ------------------------------------------------------- pieces from photos

  // Copies the photo from ChatGPT's temporary download link into the bucket.
  async function storePhoto(householdId: string, itemId: string, file: z.infer<typeof chatFile>) {
    const res = await fetch(file.download_url)
    if (!res.ok) throw new Error(`Could not download the photo (${res.status})`)
    const type = (file.mime_type ?? res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
    const ext = EXTENSIONS[type]
    if (!ext) throw new Error(`Unsupported photo type "${type || 'unknown'}"; send a JPEG, PNG or WebP`)
    const bytes = new Uint8Array(await res.arrayBuffer())
    if (bytes.byteLength > MAX_PHOTO_BYTES) throw new Error('The photo is larger than 15 MB')
    const path = `${householdId}/${itemId}.${ext}`
    const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: type, upsert: true })
    if (error) throw new Error(`Could not save the photo: ${error.message}`)
    return path
  }

  function ownerId(whose: 'me' | 'partner' | 'shared', ms: Members) {
    if (whose === 'shared') return null
    if (whose === 'me') return userId
    const partner = ms.find((m) => m.user_id !== userId)
    if (!partner) throw new Error('Your partner has not joined the wardrobe yet, so use "me" or "shared"')
    return partner.user_id
  }

  server.registerTool(
    'add_item',
    {
      title: 'Add a piece from a photo',
      description:
        'Add a new piece of clothing to the wardrobe, with the photo the user sent and the details you can see in it. Use only when the user asks to add it.',
      inputSchema: z.object({
        name: z.string().min(1).max(80).describe('Short, memorable name, e.g. "Sunday Linen Shirt"'),
        owner: z.enum(['me', 'partner', 'shared']).describe('Whose piece it is; "me" is the person you are talking to'),
        ...details,
        status: z.enum(STATUSES).optional().describe('Default keep'),
        notes: z.string().max(300).optional().describe('Short practical note in Greek, if the user gives one'),
        photo: chatFile.optional(),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      _meta: { 'openai/fileParams': ['photo'] },
    },
    async ({ name, owner: whose, photo, ...fields }) => {
      const ms = await members()
      const me = ms.find((m) => m.user_id === userId)
      if (!me) return fail('You are not part of a wardrobe yet; set one up in the app first')
      let owner_id: string | null
      try {
        owner_id = ownerId(whose, ms)
      } catch (e) {
        return fail((e as Error).message)
      }
      const { data: item, error } = await supabase
        .from('items')
        .insert({
          household_id: me.household_id,
          owner_id,
          name,
          ...fields,
          colours: fields.colours.map((c) => c.toLowerCase()),
          tags: fields.tags.map((t) => t.toLowerCase()),
        })
        .select('id')
        .single()
      if (error) return fail(error.message)
      let photoNote = 'No photo attached.'
      if (photo) {
        try {
          const photo_path = await storePhoto(me.household_id, item.id, photo)
          await supabase.from('items').update({ photo_path }).eq('id', item.id)
          photoNote = 'Photo saved.'
        } catch (e) {
          photoNote = `The piece was added, but the photo was not saved: ${(e as Error).message}`
        }
      }
      const { data } = await supabase
        .from('items')
        .select('id, name, category, status, notes, colours, material, seasons, formality, fit, tags, description')
        .eq('id', item.id)
        .single()
      return ok({ ...data, owner: whose, photo: photoNote })
    },
  )

  server.registerTool(
    'update_item_details',
    {
      title: 'Fill in or correct a piece',
      description:
        'Update the details of an existing piece, for example after the user sends a photo of something added in the app without details. Only the fields you pass are changed. Attach the photo to add or replace it.',
      inputSchema: z.object({
        id: z.string().uuid(),
        name: z.string().min(1).max(80).optional(),
        owner: z.enum(['me', 'partner', 'shared']).optional(),
        category: details.category.optional(),
        colours: details.colours.optional(),
        material: details.material.optional(),
        seasons: details.seasons.optional(),
        formality: details.formality.optional(),
        fit: details.fit.optional(),
        tags: details.tags.optional(),
        description: details.description.optional(),
        status: z.enum(STATUSES).optional(),
        notes: z.string().max(300).optional(),
        photo: chatFile.optional(),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      _meta: { 'openai/fileParams': ['photo'] },
    },
    async ({ id, owner: whose, photo, colours, tags, ...fields }) => {
      const ms = await members()
      const { data: item, error } = await supabase.from('items').select('id, household_id').eq('id', id).maybeSingle()
      if (error) return fail(error.message)
      if (!item) return fail(`No piece with id ${id}`)

      const patch: Database['public']['Tables']['items']['Update'] = {}
      for (const [key, value] of Object.entries(fields)) {
        if (value !== undefined) (patch as Record<string, unknown>)[key] = value
      }
      if (colours) patch.colours = colours.map((c) => c.toLowerCase())
      if (tags) patch.tags = tags.map((t) => t.toLowerCase())
      if (whose) {
        try {
          patch.owner_id = ownerId(whose, ms)
        } catch (e) {
          return fail((e as Error).message)
        }
      }
      let photoNote: string | undefined
      if (photo) {
        try {
          patch.photo_path = await storePhoto(item.household_id, item.id, photo)
          photoNote = 'Photo saved.'
        } catch (e) {
          photoNote = `The photo was not saved: ${(e as Error).message}`
        }
      }
      if (Object.keys(patch).length === 0) return fail(photoNote ?? 'Nothing to change')

      const { data, error: updateError } = await supabase
        .from('items')
        .update(patch)
        .eq('id', id)
        .select('id, catalog_code, name, category, status, notes, colours, material, seasons, formality, fit, tags, description, owner_id')
        .single()
      if (updateError) return fail(updateError.message)
      const { owner_id, ...rest } = data
      return ok({ ...rest, owner: owner(owner_id, ms), ...(photoNote ? { photo: photoNote } : {}) })
    },
  )

  server.registerTool(
    'make_look_link',
    {
      title: 'Link to a suggested look',
      description:
        'Returns a link that opens the DressAI app on a combination of pieces you suggest, with a button to save it as an outfit. Call it for each unsaved suggestion and put the link in your reply.',
      inputSchema: z.object({
        item_ids: z.array(z.string().uuid()).min(1).max(12),
        title: z.string().max(80).optional().describe('Short name for the look, in Greek'),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ item_ids, title }) => {
      const url = lookUrl([...new Set(item_ids)], title)
      if (!url) return fail('APP_URL is not set on the server, so no link can be made')
      return { content: [{ type: 'text' as const, text: JSON.stringify({ url }) }] }
    },
  )

  // ------------------------------------------------------------------ calendar

  const forWhom = z
    .enum(['me', 'partner', 'both'])
    .describe('"me" is the person you are talking to, "partner" the other person, "both" a couple set worn together')

  function wearerId(who: 'me' | 'partner' | 'both', ms: Members) {
    return ownerId(who === 'both' ? 'shared' : who, ms)
  }

  function wearerLabel(id: string | null, ms: Members) {
    if (!id) return 'both'
    if (id === userId) return 'me'
    return ms.find((m) => m.user_id === id)?.display_name ?? 'partner'
  }

  async function readCalendar(from: string, to: string, ms: Members) {
    const { data, error } = await supabase
      .from('calendar_entries')
      .select(
        'day, wearer_id, note, created_by, outfits(id, name, kind, occasion, note, outfit_items(position, items(id, catalog_code, name, category, status, owner_id)))',
      )
      .gte('day', from)
      .lte('day', to)
      .order('day')
    if (error) throw new Error(error.message)
    return data.map(({ day, wearer_id, outfits: outfit, ...entry }) => ({
      date: day,
      weekday: weekdayEl(day),
      for: wearerLabel(wearer_id, ms),
      ...entry,
      outfit: outfit && {
        id: outfit.id,
        name: outfit.name,
        kind: outfit.kind,
        occasion: outfit.occasion,
        note: outfit.note,
        pieces: [...outfit.outfit_items]
          .sort((a, b) => a.position - b.position)
          .flatMap((oi) => (oi.items ? [{ ...oi.items, owner_id: undefined, owner: owner(oi.items.owner_id, ms) }] : [])),
      },
    }))
  }

  server.registerTool(
    'get_calendar',
    {
      title: 'Read the outfit calendar',
      description:
        'What is planned to be worn, day by day. By default the current week, Monday to Sunday. Days with nothing planned are left out.',
      inputSchema: z.object({
        from: isoDate.optional().describe('First day, YYYY-MM-DD. Default: Monday of the current week'),
        days: z.number().int().min(1).max(31).optional().describe('How many days from "from". Default 7'),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ from, days }) => {
      const ms = await members()
      const zone = validZone(ms.find((m) => m.user_id === userId)?.time_zone) ?? FALLBACK_TIME_ZONE
      const today = todayIn(zone)
      const start = from ?? mondayOf(today)
      const end = addDays(start, (days ?? 7) - 1)
      try {
        return ok({
          today,
          time_zone: zone,
          from: start,
          to: end,
          entries: await readCalendar(start, end, ms),
          calendar_url: calendarUrl(mondayOf(start)),
        })
      } catch (e) {
        return fail((e as Error).message)
      }
    },
  )

  server.registerTool(
    'plan_outfits',
    {
      title: 'Plan outfits on the calendar',
      description:
        'Put outfits on days of the calendar, e.g. a whole week at once. Each entry uses a saved outfit (outfit_id) or a new combination of pieces (item_ids + name, saved as an outfit). A day already planned for the same person is replaced.',
      inputSchema: z.object({
        entries: z
          .array(
            z.object({
              date: isoDate.describe('YYYY-MM-DD'),
              for: forWhom.optional().describe('Default: "both" for a couple set, otherwise "me"'),
              outfit_id: z.string().uuid().optional().describe('A saved outfit'),
              item_ids: z.array(z.string().uuid()).min(1).max(12).optional().describe('Pieces of a new combination'),
              name: z.string().min(1).max(80).optional().describe('Name for a new combination, in Greek'),
              occasion: z.string().max(80).optional().describe('For a new combination, e.g. "Γραφείο"'),
              note: z.string().max(300).optional().describe('Why this day: weather, plans, e.g. "Βροχή, 12°C · γραφείο"'),
            }),
          )
          .min(1)
          .max(31),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    },
    async ({ entries }) => {
      const ms = await members()
      const me = ms.find((m) => m.user_id === userId)
      if (!me) return fail('You are not part of a wardrobe yet; set one up in the app first')

      const planned: string[] = []
      const problems: string[] = []
      for (const e of entries) {
        try {
          let outfit: { id: string; kind: string }
          if (e.outfit_id && e.item_ids) throw new Error('give outfit_id or item_ids, not both')
          if (e.outfit_id) {
            const { data, error } = await supabase
              .from('outfits')
              .select('id, kind, household_id')
              .eq('id', e.outfit_id)
              .maybeSingle()
            if (error) throw new Error(error.message)
            if (!data || data.household_id !== me.household_id) throw new Error(`no outfit with id ${e.outfit_id}`)
            outfit = data
          } else if (e.item_ids) {
            if (!e.name) throw new Error('a new combination needs a name')
            const made = await insertOutfit({ name: e.name, item_ids: e.item_ids, occasion: e.occasion })
            if (made.householdId !== me.household_id) throw new Error('pieces are not from your wardrobe')
            outfit = made
          } else {
            throw new Error('give outfit_id or item_ids')
          }

          const who = e.for ?? (outfit.kind === 'couple_set' ? 'both' : 'me')
          const wearer = wearerId(who, ms)
          let clear = supabase.from('calendar_entries').delete().eq('household_id', me.household_id).eq('day', e.date)
          clear = wearer ? clear.eq('wearer_id', wearer) : clear.is('wearer_id', null)
          const { error: clearError } = await clear
          if (clearError) throw new Error(clearError.message)
          const { error } = await supabase.from('calendar_entries').insert({
            household_id: me.household_id,
            day: e.date,
            wearer_id: wearer,
            outfit_id: outfit.id,
            note: e.note ?? null,
            created_by: 'chatgpt',
          })
          if (error) throw new Error(error.message)
          planned.push(e.date)
        } catch (err) {
          problems.push(`${e.date}: ${(err as Error).message}`)
        }
      }

      if (!planned.length) return fail(`Nothing was planned. ${problems.join('; ')}`)
      const sorted = [...planned].sort()
      try {
        return ok({
          planned: planned.length,
          problems: problems.length ? problems : undefined,
          entries: await readCalendar(sorted[0], sorted[sorted.length - 1], ms),
          calendar_url: calendarUrl(mondayOf(sorted[0])),
        })
      } catch (e) {
        return fail((e as Error).message)
      }
    },
  )

  server.registerTool(
    'remove_from_calendar',
    {
      title: 'Clear a day on the calendar',
      description: 'Remove what is planned on a day for one person (or for both). The outfit itself stays saved.',
      inputSchema: z.object({ date: isoDate.describe('YYYY-MM-DD'), for: forWhom.optional().describe('Default "me"') }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ date, for: who }) => {
      const ms = await members()
      let wearer: string | null
      try {
        wearer = wearerId(who ?? 'me', ms)
      } catch (e) {
        return fail((e as Error).message)
      }
      let q = supabase.from('calendar_entries').delete().eq('day', date)
      q = wearer ? q.eq('wearer_id', wearer) : q.is('wearer_id', null)
      const { data, error } = await q.select('id')
      if (error) return fail(error.message)
      if (!data.length) return fail(`Nothing was planned on ${date} for ${who ?? 'me'}`)
      return ok({ removed: date, for: who ?? 'me', calendar_url: calendarUrl(mondayOf(date)) })
    },
  )

  return server
}
