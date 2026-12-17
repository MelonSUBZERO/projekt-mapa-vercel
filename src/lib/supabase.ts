import "server-only";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** Klient z kluczem service_role. Uzywany WYLACZNIE na serwerze. */
export function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Brak SUPABASE_URL lub SUPABASE_SERVICE_ROLE_KEY w .env.local");
  }
  client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}
