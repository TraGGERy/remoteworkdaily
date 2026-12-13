import fs from "fs";
import path from "path";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";

export interface SubscriberRecord {
  id: string;
  email: string;
  category: string;
  status: "active" | "unsubscribed";
  created_at: string;
  updated_at: string;
  last_digest_sent_at?: string | null;
  is_pro?: boolean;
}

const DATA_FILE = path.join(process.cwd(), "data", "subscribers.json");
let memoryCache: Map<string, SubscriberRecord> | null = null;
let lastLoadedMtimeMs = 0;

function ensureCache(): Map<string, SubscriberRecord> {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const mtimeMs = fs.statSync(DATA_FILE).mtimeMs;
      if (memoryCache && mtimeMs === lastLoadedMtimeMs) {
        return memoryCache;
      }
      const nextCache = new Map<string, SubscriberRecord>();
      const content = fs.readFileSync(DATA_FILE, "utf-8");
      const records = JSON.parse(content) as SubscriberRecord[];
      if (Array.isArray(records)) {
        for (const r of records) {
          if (r.email) {
            nextCache.set(r.email.toLowerCase().trim(), r);
          }
        }
      }
      memoryCache = nextCache;
      lastLoadedMtimeMs = mtimeMs;
      return memoryCache;
    }
  } catch (err) {
    console.warn("[Subscribers] Could not read local subscribers file:", err);
  }

  if (!memoryCache || lastLoadedMtimeMs !== 0) {
    memoryCache = new Map();
    lastLoadedMtimeMs = 0;
  }
  return memoryCache;
}

function persistToDisk() {
  if (!memoryCache) return;
  try {
    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const array = Array.from(memoryCache.values());
    fs.writeFileSync(DATA_FILE, JSON.stringify(array, null, 2), "utf-8");
    lastLoadedMtimeMs = fs.statSync(DATA_FILE).mtimeMs;
  } catch (err) {
    console.warn("[Subscribers] Could not persist subscribers to disk:", err);
  }
}

/**
 * Saves or updates a subscriber in the local database and syncs to Supabase if reachable.
 */
export async function saveSubscriber(sub: {
  email: string;
  category?: string;
  status?: "active" | "unsubscribed";
}): Promise<SubscriberRecord> {
  const cache = ensureCache();
  const normalizedEmail = sub.email.toLowerCase().trim();
  const existing = cache.get(normalizedEmail);

  const now = new Date().toISOString();
  const record: SubscriberRecord = {
    id: existing?.id || `sub_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    email: normalizedEmail,
    category: sub.category || existing?.category || "all",
    status: sub.status || existing?.status || "active",
    created_at: existing?.created_at || now,
    updated_at: now,
    last_digest_sent_at: existing?.last_digest_sent_at || null,
    is_pro: existing?.is_pro || false,
  };

  // 1. Instant local persistence
  cache.set(normalizedEmail, record);
  persistToDisk();

  // 2. Cloud DB Sync to Supabase
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        await supabase.from("subscribers").upsert(
          {
            email: normalizedEmail,
            category: record.category,
            status: record.status,
            updated_at: record.updated_at,
          },
          { onConflict: "email" }
        );
      } catch (err) {
        console.warn("[Supabase Sync Notice] Cloud DB unreachable, saved to persistent local store:", err);
      }
    }
  }

  return record;
}

/**
 * Retrieves a subscriber by email.
 */
export function getSubscriber(email: string): SubscriberRecord | null {
  if (!email) return null;
  const cache = ensureCache();
  return cache.get(email.toLowerCase().trim()) || null;
}

/**
 * Returns total active subscribers count.
 */
export function getSubscribersCount(): number {
  const cache = ensureCache();
  let count = 0;
  for (const sub of cache.values()) {
    if (sub.status === "active") count++;
  }
  return count;
}

/**
 * Returns all active subscribers from the persistent database.
 */
export function getAllActiveSubscribers(): SubscriberRecord[] {
  const cache = ensureCache();
  return Array.from(cache.values()).filter((s) => s.status === "active");
}

/**
 * Permanently removes a subscriber record by email upon account deletion.
 * Cleans both memory cache, persistent JSON file, and Supabase cloud store.
 */
export async function deleteSubscriber(email: string): Promise<boolean> {
  if (!email) return false;
  const normalizedEmail = email.toLowerCase().trim();
  const cache = ensureCache();
  cache.delete(normalizedEmail);
  persistToDisk();

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        await supabase
          .from("subscribers")
          .delete()
          .ilike("email", normalizedEmail);
      } catch (err) {
        console.warn("[Subscribers Delete] Supabase delete bypassed:", err);
      }
    }
  }

  return true;
}

/**
 * Updates the last digest sent timestamp for a newsletter subscriber.
 */
export async function updateSubscriberDigestSent(
  email: string,
  sentAt?: string
): Promise<boolean> {
  if (!email) return false;
  const normalizedEmail = email.toLowerCase().trim();
  const cache = ensureCache();
  const existing = cache.get(normalizedEmail);

  if (existing) {
    existing.last_digest_sent_at = sentAt || new Date().toISOString();
    existing.updated_at = new Date().toISOString();
    persistToDisk();
    return true;
  }
  return false;
}


