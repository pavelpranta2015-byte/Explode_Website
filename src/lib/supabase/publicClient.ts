import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Clean, Universal Supabase Read-Client for data queries (Server and Client safe)
 * Uses public anon key so it can run during static generation, server components,
 * and client components without depending on next/headers cookies.
 */
let cachedClient: ReturnType<typeof createSupabaseClient> | null = null;

export function getPublicSupabaseClient() {
  if (cachedClient) return cachedClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return null;
  }

  cachedClient = createSupabaseClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedClient;
}
