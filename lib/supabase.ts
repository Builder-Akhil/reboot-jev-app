import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Server-side Supabase client. Only import this from server code (route
// handlers, server components). It uses the service role key, which must never
// reach the browser, so both variables are read without a NEXT_PUBLIC_ prefix.
let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (client) return client;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.");
  }

  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
