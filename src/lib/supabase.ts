import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_SUPABASE_URL, STORAGE_KEYS } from "@/lib/constants";
import type { SupabaseRuntimeConfig } from "@/types/chat";

export function getEffectiveSupabaseConfig(): SupabaseRuntimeConfig | null {
  const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const envKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey };
  }

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.supabaseConfig);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SupabaseRuntimeConfig>;
        const url = parsed.url?.trim() || envUrl || DEFAULT_SUPABASE_URL;
        const anonKey = parsed.anonKey?.trim() || "";
        if (url && anonKey) {
          return { url, anonKey };
        }
      }
    } catch {
      // Ignore malformed localStorage entries
    }
  }

  return null;
}

export function saveRuntimeSupabaseConfig(config: SupabaseRuntimeConfig | null): void {
  if (typeof window === "undefined") return;
  if (!config || !config.anonKey.trim()) {
    window.localStorage.removeItem(STORAGE_KEYS.supabaseConfig);
    return;
  }
  window.localStorage.setItem(
    STORAGE_KEYS.supabaseConfig,
    JSON.stringify({
      url: config.url.trim() || DEFAULT_SUPABASE_URL,
      anonKey: config.anonKey.trim(),
    }),
  );
}

let cachedKey = "";
let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getEffectiveSupabaseConfig();
  if (!cfg) return null;

  const cacheSignature = `${cfg.url}::${cfg.anonKey}`;
  if (cachedClient && cachedKey === cacheSignature) {
    return cachedClient;
  }

  cachedKey = cacheSignature;
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });
  return cachedClient;
}
