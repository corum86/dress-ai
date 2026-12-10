// MCP server for ChatGPT (or any MCP client).
//
// withOAuthProtectedResource() publishes the OAuth discovery document, so
// ChatGPT finds Supabase Auth and signs in as one of you. withSupabase()
// rejects requests without a valid user token and hands every tool a
// Supabase client scoped to that user, so RLS decides what ChatGPT can
// see and change.
import { createMcpHandler } from '@modelcontextprotocol/server'
import { pipeline } from '@supabase/middleware'
import { withOAuthProtectedResource, withSupabase } from '@supabase/server'
import type { Database } from '../_shared/database.types.ts'
import { buildServer } from './server.ts'

export default {
  fetch: pipeline(
    [withOAuthProtectedResource(), withSupabase<Database>({ auth: 'user' })],
    async (req, { supabase, userClaims }) => {
      const handler = createMcpHandler(
        () => buildServer(supabase, userClaims!.id),
        { onerror: (error) => console.error('MCP request failed', error) },
      )
      return handler.fetch(req)
    },
  ),
}
