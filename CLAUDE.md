# DressAI: notes for Claude

Shared wardrobe app for a couple, Άννα and Σέρτζιο (the developer). They talk to it through ChatGPT via an MCP
server. Built Dec 2026; this file carries over the context from the first chat sessions.

## Stack

- **web/**: React 19 + Vite 8 + TypeScript 7 + Tailwind 4 PWA, react-router 8. Deployed on Vercel
  (https://dress-ai-zeta.vercel.app). Dev: `npm run dev` (localhost:5173), `npm run dev:phone` (LAN).
- **Supabase** project `jvsdmibtmnsewnbodcjo`: Postgres + RLS, Auth (email/password + OAuth 2.1 server for
  ChatGPT), Storage bucket `dress-ai-bkt` (private, signed URLs), Realtime on items/outfits/outfit_items.
- **supabase/functions/mcp/**: the only Edge Function. MCP server (`@modelcontextprotocol/server` v2 +
  `@supabase/server` `withOAuthProtectedResource` + `withSupabase({ auth: 'user' })`), so every tool runs as the
  signed-in user and RLS applies. Imports are `npm:` only (see deno.json).
- No OpenAI API anywhere, on purpose: ChatGPT (her Plus plan) does the thinking and reads photos itself.

## Data model (supabase/migrations)

households, household_members (display_name), items, outfits, outfit_items. Access = household membership
(`is_household_member`). items carry `catalog_code` ('Νο 25' for Άννα, 'Π1'/'ΠΚ3'… for Σέρτζιο, unique per owner),
`status` (keep, trial, casual = in rotation; repair, out, memento, confirm, leaving = out of rotation; generated
column `in_rotation`), `notes`, `section` (catalogue section), `owner_id` (null = shared).
Fuzzy search (wardrobe search box, MCP `search_items` text/colour) is `search.ts`, also in both folders and kept
identical. Allowed values live in `constants.ts` (both `supabase/functions/_shared/` and `web/src/lib/`, keep in sync), not in
`database.types.ts`, which `npm run types` regenerates.

## Conventions

- UI text is Greek; DB values stay English keys, shown through `web/src/lib/labels.ts`. Dates `el-GR`.
- Saved content (names, colours, notes) is Greek; colours are neuter lowercase words ("μαύρο", "σκούρο μπλε").
- MCP tools: search_items (default: the asker's own + shared, in-rotation only; `code`, `status`, `include_all`,
  `owner`), get_item, list_outfits, get_outfit, add_item / update_item_details (photo via `openai/fileParams`),
  create_outfit, rename_item, rename_outfit, set_outfit_items, make_look_link. Results get `app_url` links from the
  `APP_URL` secret; ChatGPT is told to link every piece and to give `/look?items=…&title=…` links for unsaved looks.
- Web routes: / (wardrobe), /add, /items/:id, /outfits, /outfits/new, /outfits/:id, /look, /profile, /setup,
  /login, /oauth/consent (ChatGPT's OAuth consent; Supabase sends it to `<Site URL>/oauth/consent`).
- "Ask ChatGPT" buttons open `chatgpt.com/?q=…` (unofficial) and copy the prompt as fallback; prompts in
  `web/src/lib/chatgpt.ts`. The ChatGPT plugin is named `dress-ai`.

## Commands (repo root, Windows)

- `npm run db:push` (passes `--remote`; Supabase CLI 3 targets local Docker by default)
- `npm run functions:deploy`, secrets: `npx supabase secrets set APP_URL=…`
- `npm run types` (regenerates database types; then copy to web/src/lib)
- `npm run import:check` / `npm run import:catalogs -- --anna <email> --sergio <email>` (needs `.env` with the
  secret key; data in `import/`, which is git-ignored personal data)

## Gotchas learned

- `VITE_SUPABASE_URL` is `https://<ref>.supabase.co`, not the `db.` host.
- Hosted Site URL is set in the dashboard; `supabase/config.jsonc` only affects a local stack.
- After changing MCP tools or instructions: deploy, then refresh the plugin in ChatGPT and start a new chat.
- Root npm scripts that call another npm need `-- --flag` to pass flags through.
- The session context waits until the household is loaded for the current user (reload used to bounce to /setup).

## Open

- Confirm that write actions work from Άννα's ChatGPT Plus account (rename a piece).
- After the catalogue import, many pieces have no description/season/material yet; ChatGPT can fill them in.
