# DressAI

A shared wardrobe for two: every piece of clothing, named outfits and couple sets. The app is in Greek.
ChatGPT talks to the same data through an MCP server, signed in as one of you.

```
web/                          React + Vite + Tailwind PWA (install it on your phone from the browser)
  src/pages/OAuthConsent.tsx  the screen ChatGPT opens to ask for your OK
supabase/
  config.jsonc                local Supabase config (OAuth server on, dynamic client registration on)
  migrations/                 tables, row-level security, storage policies
  functions/mcp/              MCP server: search_items, get_item, list_outfits, get_outfit,
                              add_item, update_item_details, create_outfit, rename_item,
                              rename_outfit, set_outfit_items, make_look_link,
                              get_calendar, plan_outfits, remove_from_calendar
  functions/_shared/          database types
```

## 1. Install

Node 20 or later.

```bash
npm run setup          # installs the Supabase CLI here and the web app's packages
```

## 2. Connect your Supabase project

```bash
npx supabase login
npx supabase link --project-ref YOUR-PROJECT-REF
```

**Bucket.** Photos go into the existing bucket `dress-ai-bkt`, stored as `<household_id>/<item_id>.jpg`. Keep it
private: the app and ChatGPT get short-lived signed URLs.

```bash
npm run db:push        # tables, RLS, storage policies, live updates, catalogue fields
```

If your project already has tables called `items`, `outfits`, `households` or `household_members`, rename or drop
them first.

### Import the two catalogues (Άννα 202 pieces, Σέρτζιο 76)

`import/catalogs/` holds both printed catalogues as data (`catalog.json`) with 276 photos. Each piece keeps its
catalogue number (`Νο 25`, `Π1`…), status, note and section.

1. Both of you sign up in the app once and are in the same wardrobe (one creates it, the other joins with the
   invite code under Προφίλ).
2. `cp .env.example .env` and put the **secret key** in it (Project Settings → API Keys → `sb_secret_…`). It
   bypasses row-level security, so it only lives in this `.env`, never in `web/`.
3. Check, then import:

```bash
npm install                 # once, for the import script
npm run import:check        # reads the data and photos, writes nothing
npm run import:catalogs -- --anna ANNA@EMAIL --sergio YOUR@EMAIL
```

Running it again skips pieces that are already there (add `--update` to overwrite name, status, notes and
category from the catalogue). The two sets (Νο 38 + Νο 39, Κοστούμι Κ1) are saved as outfits.

Status: κρατάμε / μένει, υπό δοκιμή and μόνο casual are in use; ενθύμιο, επιβεβαίωση, επισκευή / καθαρισμός,
μαζεμένο προσωρινά and προτείνεται να φύγει are left out of outfits that ChatGPT suggests. Change a piece's status
in the app at any time.

## 3. Supabase dashboard settings

- **Project Settings → JWT Keys:** use an asymmetric signing key (ES256 or RS256). The MCP server rejects legacy
  HS256 tokens. Newer projects already have one.
- **Authentication → OAuth Server:** enable it, set the authorization path to `/oauth/consent`, and turn on
  dynamic client registration (ChatGPT registers itself).
- **Authentication → URL Configuration:** Site URL = where the web app runs (`http://localhost:5173` while
  developing, your deployed URL later). Add both to the redirect URLs. New projects start with
  `http://localhost:3000`, and `supabase/config.jsonc` only affects a local Supabase stack, so set it here.
  ChatGPT's sign-in opens `<Site URL>/oauth/consent`.

## 4. Deploy the MCP server

```bash
npx supabase secrets set APP_URL=http://localhost:5173   # later: your Vercel URL
npm run functions:deploy
```

`APP_URL` is where ChatGPT's links point: names of pieces and outfits in its replies open them in DressAI, and
suggested looks open `/look`, where one tap saves them as an outfit. A planned week opens `/calendar`.

The weekly calendar counts "today" in each person's own time zone, which the app saves from their device when it
opens. Until someone has opened the app, `APP_TIME_ZONE` (e.g. `Europe/Berlin`, default UTC) is used.

No API keys needed: ChatGPT itself looks at the photos and writes the details (step 7).

## 5. Run the app

```bash
cp web/.env.example web/.env.local    # fill in URL, publishable key, bucket name
npm run dev                           # http://localhost:5173, reloads on every save
npm run dev:phone                     # also reachable from your phone on the same Wi-Fi
```

The local app talks to your hosted Supabase project, so there is nothing to deploy while you work on the app.
Changes to the functions go live with `npm run functions:deploy` (a few seconds).

One of you creates an account and a wardrobe; the other creates an account and joins with the invite code shown
under **Profile**.

## 6. Deploy the app

Needed once you want to use it for real: on her phone, or when she connects ChatGPT from her own device.
Any static host works:

- **Vercel / Netlify / Cloudflare Pages:** root directory `web`, build command `npm run build`, output `dist`,
  and the three `VITE_…` variables from `.env.local`. SPA rewrites are already in `web/vercel.json` and
  `web/public/_redirects`.

Then set the deployed URL as the Site URL in Supabase (step 3).

## 7. Connect ChatGPT

1. On chatgpt.com (web): **Plugins → + → Add custom MCP server**, and name it `dress-ai` (the app's Ask ChatGPT
   questions refer to it by that name; set `VITE_CHATGPT_APP_NAME` if you pick another).
2. URL: `https://YOUR-PROJECT-REF.supabase.co/functions/v1/mcp` (also shown under Profile in the app),
   authentication: OAuth.
3. ChatGPT opens your app's consent screen; sign in and press **Allow**. The screen opens in your own browser at
   the Site URL, so during development it can be `http://localhost:5173` as long as `npm run dev` is running on
   the same computer.
4. Test a write first: ask ChatGPT to rename a piece. If personal-plan accounts turn out to be read-only for
   custom MCP servers, ChatGPT can still search and suggest; save outfits with **New outfit** in the app.

### Ask ChatGPT from the app

- **Ask ChatGPT** buttons (Wardrobe, Outfits, a piece, an outfit) open ChatGPT with a ready-made question about
  what's on screen, or your own. The question is also copied, in case ChatGPT opens with an empty box: the
  `chatgpt.com/?q=` link that fills it in is not an official OpenAI feature.
- **Send photo to ChatGPT** (inside Ask ChatGPT on a piece) opens the phone's share menu with the photo and a
  note to fill in or check the details. Needs the deployed HTTPS app on a phone; elsewhere it offers to save the
  photo instead.
- Whatever ChatGPT saves appears in the app straight away (Supabase Realtime), with a short notice.

### Adding pieces with ChatGPT

ChatGPT does the describing, so the details (colour, material, season, formality, fit, description) come from
her ChatGPT plan, with no API costs.

- **New piece:** send a photo in ChatGPT and say e.g. *"Add this to my wardrobe as Sunday Linen Shirt."*
  ChatGPT calls `add_item` with the details and the photo, which is copied into `dress-ai-bkt`.
- **Piece added in the app:** send a photo of it and say *"Fill in the details for Sunday Linen Shirt."*
  ChatGPT finds it and calls `update_item_details`.
- Send photos from ChatGPT in a browser if the mobile app's uploads don't arrive. JPEG, PNG and WebP work;
  iPhone HEIC photos are turned down, so export them as JPEG first.

## Useful commands

```bash
npm run types                                   # regenerate database types from the linked project
npx supabase start && npx supabase functions serve   # local Supabase (needs Docker)
```

The CLI targets the local stack by default for database commands; the scripts above pass `--remote` so they use
your linked project. Function logs (what ChatGPT called) are in the dashboard under Edge Functions → mcp → Logs.
