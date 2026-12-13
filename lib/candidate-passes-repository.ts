import fs from "fs";
import path from "path";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import { getUserProfileByEmail, setUserProStatus } from "./user-profiles-repository";

export const STARTER_PASS_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export interface CandidatePassRecord {
  id: string;
  email: string;
  amount: number;
  currency: string;
  stripe_session_id?: string | null;
  stripe_payment_intent?: string | null;
  status: "active" | "refunded" | "expired";
  plan: string;
  created_at: string;
  expires_at?: string | null;
  last_digest_sent_at?: string | null;
  upgrade_reminder_sent_at?: string | null;
  target_roles?: string[];
  selected_categories?: string[];
  saved_job_ids?: string[];
  min_salary?: number;
  preferred_location?: string;
}

export interface PassExpirationInfo {
  isExpired: boolean;
  expiresAt: string | null;
  daysRemaining: number | null;
  msRemaining: number | null;
}

/**
 * Computes expiration status for a candidate pass.
 * 7-Day Starter Passes ($2.99 one-time) automatically expire exactly 7 days after activation.
 */
export function getPassExpirationInfo(
  pass: Pick<CandidatePassRecord, "plan" | "status" | "created_at" | "expires_at">,
  nowMs: number = Date.now()
): PassExpirationInfo {
  if (pass.status !== "active") {
    return { isExpired: true, expiresAt: pass.expires_at || null, daysRemaining: 0, msRemaining: 0 };
  }

  if (pass.plan !== "starter" && !pass.expires_at) {
    return { isExpired: false, expiresAt: null, daysRemaining: null, msRemaining: null };
  }

  const createdMs = Date.parse(pass.created_at) || nowMs;
  const expiresMs = pass.expires_at ? Date.parse(pass.expires_at) : createdMs + STARTER_PASS_DURATION_MS;
  const msRemaining = Math.max(0, expiresMs - nowMs);
  const daysRemaining = msRemaining > 0 ? Math.ceil(msRemaining / (24 * 60 * 60 * 1000)) : 0;

  return {
    isExpired: msRemaining <= 0,
    expiresAt: new Date(expiresMs).toISOString(),
    daysRemaining,
    msRemaining,
  };
}

const DATA_FILE = path.join(process.cwd(), "data", "candidate-passes.json");
let memoryCache: Map<string, CandidatePassRecord> | null = null;
let lastLoadedMtimeMs = 0;

function ensureCache(): Map<string, CandidatePassRecord> {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const mtimeMs = fs.statSync(DATA_FILE).mtimeMs;
      if (memoryCache && mtimeMs === lastLoadedMtimeMs) {
        return memoryCache;
      }
      const nextCache = new Map<string, CandidatePassRecord>();
      const content = fs.readFileSync(DATA_FILE, "utf-8");
      const records = JSON.parse(content) as CandidatePassRecord[];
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
    console.warn("[Candidate Passes] Could not read local passes file:", err);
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
    console.warn("[Candidate Passes] Could not persist passes to disk:", err);
  }
}

/**
 * Saves or updates a candidate pass locally and syncs to Supabase if reachable.
 */
export async function saveCandidatePass(pass: {
  email: string;
  amount: number;
  currency?: string;
  stripe_session_id?: string | null;
  stripe_payment_intent?: string | null;
  status?: "active" | "refunded" | "expired";
  plan?: string;
  target_roles?: string[];
  selected_categories?: string[];
  saved_job_ids?: string[];
  min_salary?: number;
  preferred_location?: string;
}): Promise<CandidatePassRecord> {
  const cache = ensureCache();
  const normalizedEmail = pass.email.toLowerCase().trim();
  const existing = cache.get(normalizedEmail);

  const isNewPurchase = Boolean(
    pass.stripe_session_id && pass.stripe_session_id !== existing?.stripe_session_id
  ) || Boolean(existing && pass.plan && pass.plan !== existing.plan);
  const resolvedPlan = pass.plan || existing?.plan || "monthly";
  const createdAt = isNewPurchase || !existing?.created_at ? new Date().toISOString() : existing.created_at;
  const expiresAt =
    resolvedPlan === "starter"
      ? new Date(Date.parse(createdAt) + STARTER_PASS_DURATION_MS).toISOString()
      : null;

  const record: CandidatePassRecord = {
    id: existing?.id || `pass_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    email: normalizedEmail,
    amount: pass.amount,
    currency: (pass.currency || existing?.currency || "USD").toUpperCase(),
    stripe_session_id: pass.stripe_session_id || existing?.stripe_session_id || null,
    stripe_payment_intent: pass.stripe_payment_intent || existing?.stripe_payment_intent || null,
    status: pass.status || (isNewPurchase ? "active" : existing?.status) || "active",
    plan: resolvedPlan,
    created_at: createdAt,
    expires_at: expiresAt,
    last_digest_sent_at: existing?.last_digest_sent_at || null,
    upgrade_reminder_sent_at: isNewPurchase ? null : existing?.upgrade_reminder_sent_at || null,
    target_roles: pass.target_roles || existing?.target_roles || [],
    selected_categories: pass.selected_categories || existing?.selected_categories || [],
    saved_job_ids: pass.saved_job_ids || existing?.saved_job_ids || [],
    min_salary: pass.min_salary ?? existing?.min_salary ?? 0,
    preferred_location: pass.preferred_location || existing?.preferred_location || "Worldwide",
  };

  // 1. Instant local persistence
  cache.set(normalizedEmail, record);
  persistToDisk();

  // 2. Cloud DB Sync to Supabase
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const basePayload = {
          email: normalizedEmail,
          amount: record.amount,
          currency: record.currency,
          stripe_session_id: record.stripe_session_id,
          stripe_payment_intent: record.stripe_payment_intent,
          status: record.status,
          plan: record.plan,
        };
        const extendedPayload = {
          ...basePayload,
          expires_at: record.expires_at,
          last_digest_sent_at: record.last_digest_sent_at,
          upgrade_reminder_sent_at: record.upgrade_reminder_sent_at,
          target_roles: record.target_roles,
          selected_categories: record.selected_categories,
          saved_job_ids: record.saved_job_ids,
          min_salary: record.min_salary,
          preferred_location: record.preferred_location,
        };

        const { error } = await supabase
          .from("candidate_passes")
          .upsert(extendedPayload, { onConflict: "stripe_session_id" });

        if (error) {
          console.warn(
            "[Supabase Sync Notice] Extended candidate_passes upsert failed, retrying with base columns:",
            error.message
          );
          const { error: fallbackError } = await supabase
            .from("candidate_passes")
            .upsert(basePayload, { onConflict: "stripe_session_id" });
          if (fallbackError) {
            console.warn(
              "[Supabase Sync Error] Base candidate_passes upsert failed, retained in local store:",
              fallbackError.message
            );
          }
        }
      } catch (err) {
        console.warn("[Supabase Sync Notice] Cloud DB unreachable, saved to persistent local store:", err);
      }
    }
  }

  return record;
}

function mapCloudRowToCandidatePass(data: Record<string, unknown>): CandidatePassRecord {
  return {
    id: String(data.id || ""),
    email: String(data.email || "").toLowerCase().trim(),
    amount: Number(data.amount) || 0,
    currency: String(data.currency || "USD"),
    stripe_session_id: (data.stripe_session_id as string | null) ?? null,
    stripe_payment_intent: (data.stripe_payment_intent as string | null) ?? null,
    status: (data.status as CandidatePassRecord["status"]) || "active",
    plan: String(data.plan || "monthly"),
    created_at: String(data.created_at || new Date().toISOString()),
    expires_at: (data.expires_at as string | null) ?? null,
    last_digest_sent_at: (data.last_digest_sent_at as string | null) ?? null,
    upgrade_reminder_sent_at: (data.upgrade_reminder_sent_at as string | null) ?? null,
    target_roles: Array.isArray(data.target_roles) ? (data.target_roles as string[]) : [],
    selected_categories: Array.isArray(data.selected_categories) ? (data.selected_categories as string[]) : [],
    saved_job_ids: Array.isArray(data.saved_job_ids) ? (data.saved_job_ids as string[]) : [],
    min_salary: data.min_salary !== undefined && data.min_salary !== null ? Number(data.min_salary) : 0,
    preferred_location: typeof data.preferred_location === "string" ? data.preferred_location : "Worldwide",
  };
}

const EXTENDED_PASS_COLUMNS =
  "id, email, amount, currency, stripe_session_id, stripe_payment_intent, status, created_at, plan, expires_at, last_digest_sent_at, upgrade_reminder_sent_at, target_roles, selected_categories, saved_job_ids, min_salary, preferred_location";
const BASE_PASS_COLUMNS =
  "id, email, amount, currency, stripe_session_id, stripe_payment_intent, status, created_at, plan";

/**
 * Retrieves the candidate pass for an email.
 * Checks local persistent store first, then attempts cloud DB.
 */
export async function getActiveCandidatePass(email: string): Promise<CandidatePassRecord | null> {
  if (!email) return null;
  const normalizedEmail = email.toLowerCase().trim();
  const cache = ensureCache();

  // Check local persistent database first
  const local = cache.get(normalizedEmail);
  if (local && local.status === "active") {
    const expInfo = getPassExpirationInfo(local);
    if (expInfo.isExpired) {
      await expireCandidatePass(normalizedEmail);
      return null;
    }
    return { ...local, expires_at: expInfo.expiresAt };
  }

  // Fallback to Supabase if configured
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const extendedQuery = await supabase
          .from("candidate_passes")
          .select(EXTENDED_PASS_COLUMNS)
          .ilike("email", normalizedEmail)
          .eq("status", "active")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        let data: Record<string, unknown> | null = extendedQuery.data as Record<string, unknown> | null;
        let error = extendedQuery.error;

        if (error) {
          const baseQuery = await supabase
            .from("candidate_passes")
            .select(BASE_PASS_COLUMNS)
            .ilike("email", normalizedEmail)
            .eq("status", "active")
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          data = baseQuery.data as Record<string, unknown> | null;
          error = baseQuery.error;
        }

        if (!error && data) {
          const cloudRecord = mapCloudRowToCandidatePass(data);
          const expInfo = getPassExpirationInfo(cloudRecord);
          if (expInfo.isExpired) {
            await expireCandidatePass(normalizedEmail);
            return null;
          }
          cloudRecord.expires_at = expInfo.expiresAt;
          cache.set(normalizedEmail, cloudRecord);
          persistToDisk();
          return cloudRecord;
        }
      } catch (err) {
        console.warn("[Candidate Pass Check] Supabase check bypassed, using local store:", err);
      }
    }
  }

  return null;
}

/**
 * Marks a candidate pass as expired (e.g. on subscription cancellation or 7-day starter expiry)
 * and revokes Pro status in user_profiles so expired passes do not retain Pro access.
 */
export async function expireCandidatePass(email: string): Promise<boolean> {
  if (!email) return false;
  const normalizedEmail = email.toLowerCase().trim();
  const cache = ensureCache();
  const existing = cache.get(normalizedEmail);

  if (existing) {
    existing.status = "expired";
    persistToDisk();
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const { error } = await supabase
          .from("candidate_passes")
          .update({ status: "expired" })
          .ilike("email", normalizedEmail);
        if (error) {
          console.warn("[Candidate Pass Expire] Supabase candidate_passes update error:", error.message);
        }
      } catch (err) {
        console.warn("[Candidate Pass Expire] Supabase update bypassed:", err);
      }
    }
  }

  // Revoke Pro status in user_profiles (both local cache and Supabase)
  try {
    const profile = await getUserProfileByEmail(normalizedEmail);
    if (profile) {
      await setUserProStatus(profile.clerk_user_id, false);
    }
  } catch (err) {
    console.warn("[Candidate Pass Expire] User profile Pro revocation notice:", err);
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const { error } = await supabase
          .from("user_profiles")
          .update({ is_pro: false })
          .ilike("email", normalizedEmail);
        if (error) {
          console.warn("[Candidate Pass Expire] Supabase user_profiles revocation error:", error.message);
        }
      } catch (err) {
        console.warn("[Candidate Pass Expire] Supabase user_profiles revocation bypassed:", err);
      }
    }
  }

  return true;
}

/**
 * Permanently removes candidate pass records for an email upon account deletion.
 * Ensures no orphan entitlement data remains in local cache or cloud database.
 */
export async function deleteCandidatePass(email: string): Promise<boolean> {
  if (!email) return false;
  const normalizedEmail = email.toLowerCase().trim();
  const cache = ensureCache();
  cache.delete(normalizedEmail);
  persistToDisk();

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const { error } = await supabase
          .from("candidate_passes")
          .delete()
          .ilike("email", normalizedEmail);
        if (error) {
          console.warn("[Candidate Pass Delete] Supabase delete error:", error.message);
        }
      } catch (err) {
        console.warn("[Candidate Pass Delete] Supabase delete bypassed:", err);
      }
    }
  }

  return true;
}

/**
 * Returns all currently active (non-expired) candidate passes from local cache.
 */
export function getAllActiveCandidatePasses(): CandidatePassRecord[] {
  const cache = ensureCache();
  return Array.from(cache.values()).filter(
    (p) => p.status === "active" && !getPassExpirationInfo(p).isExpired
  );
}

/**
 * Queries Supabase first for all active (non-expired) candidate passes and merges with local cache.
 * Required for Vercel serverless crons where local JSON cache starts empty on cold starts.
 */
export async function getAllActiveCandidatePassesAsync(): Promise<CandidatePassRecord[]> {
  const cache = ensureCache();
  const merged = new Map<string, CandidatePassRecord>();

  // 1. Seed with active, non-expired local cache entries
  for (const pass of cache.values()) {
    if (pass.status === "active") {
      const info = getPassExpirationInfo(pass);
      if (!info.isExpired) {
        merged.set(pass.email.toLowerCase().trim(), { ...pass, expires_at: info.expiresAt });
      }
    }
  }

  // 2. Query Supabase candidate_passes for active passes and merge (cloud takes priority)
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const extendedQuery = await supabase
          .from("candidate_passes")
          .select(EXTENDED_PASS_COLUMNS)
          .eq("status", "active")
          .order("created_at", { ascending: false });

        let rows: Record<string, unknown>[] | null = extendedQuery.data as Record<string, unknown>[] | null;
        let queryError = extendedQuery.error;

        if (queryError) {
          console.warn(
            "[Candidate Passes] Extended select failed, falling back to base columns:",
            queryError.message
          );
          const baseQuery = await supabase
            .from("candidate_passes")
            .select(BASE_PASS_COLUMNS)
            .eq("status", "active")
            .order("created_at", { ascending: false });
          rows = baseQuery.data as Record<string, unknown>[] | null;
          queryError = baseQuery.error;
        }

        if (!queryError && Array.isArray(rows)) {
          const seenEmails = new Set<string>();
          for (const row of rows) {
            const cloudRecord = mapCloudRowToCandidatePass(row);
            if (!cloudRecord.email || seenEmails.has(cloudRecord.email)) continue;
            seenEmails.add(cloudRecord.email);

            const localMatch = cache.get(cloudRecord.email);
            const combined: CandidatePassRecord = {
              ...cloudRecord,
              last_digest_sent_at: cloudRecord.last_digest_sent_at || localMatch?.last_digest_sent_at || null,
              upgrade_reminder_sent_at:
                cloudRecord.upgrade_reminder_sent_at || localMatch?.upgrade_reminder_sent_at || null,
              target_roles:
                cloudRecord.target_roles && cloudRecord.target_roles.length > 0
                  ? cloudRecord.target_roles
                  : localMatch?.target_roles || [],
              selected_categories:
                cloudRecord.selected_categories && cloudRecord.selected_categories.length > 0
                  ? cloudRecord.selected_categories
                  : localMatch?.selected_categories || [],
              saved_job_ids:
                cloudRecord.saved_job_ids && cloudRecord.saved_job_ids.length > 0
                  ? cloudRecord.saved_job_ids
                  : localMatch?.saved_job_ids || [],
              min_salary: cloudRecord.min_salary || localMatch?.min_salary || 0,
              preferred_location: cloudRecord.preferred_location || localMatch?.preferred_location || "Worldwide",
            };

            const info = getPassExpirationInfo(combined);
            if (info.isExpired) {
              merged.delete(cloudRecord.email);
              await expireCandidatePass(cloudRecord.email);
              continue;
            }

            combined.expires_at = info.expiresAt;
            merged.set(cloudRecord.email, combined);
            cache.set(cloudRecord.email, combined);
          }
          persistToDisk();
        }
      } catch (err) {
        console.warn("[Candidate Passes] Supabase active passes fetch bypassed:", err);
      }
    }
  }

  return Array.from(merged.values());
}

/**
 * Returns active 7-Day Starter Pass holders on Day 5–6 (<= withinDays remaining)
 * who have not yet received their upgrade reminder email (local cache only).
 */
export function getExpiringStarterPasses(withinDays: number = 2): Array<CandidatePassRecord & { daysRemaining: number }> {
  const cache = ensureCache();
  const results: Array<CandidatePassRecord & { daysRemaining: number }> = [];
  for (const pass of cache.values()) {
    if (pass.status !== "active" || pass.plan !== "starter" || pass.upgrade_reminder_sent_at) {
      continue;
    }
    const info = getPassExpirationInfo(pass);
    if (!info.isExpired && info.daysRemaining !== null && info.daysRemaining <= withinDays) {
      results.push({ ...pass, daysRemaining: info.daysRemaining });
    }
  }
  return results;
}

/**
 * Queries Supabase + local cache for active 7-Day Starter Pass holders on Day 5–6
 * (<= withinDays remaining) who have not yet received their upgrade reminder email.
 */
export async function getExpiringStarterPassesAsync(
  withinDays: number = 2
): Promise<Array<CandidatePassRecord & { daysRemaining: number }>> {
  const activePasses = await getAllActiveCandidatePassesAsync();
  const results: Array<CandidatePassRecord & { daysRemaining: number }> = [];
  for (const pass of activePasses) {
    if (pass.status !== "active" || pass.plan !== "starter" || pass.upgrade_reminder_sent_at) {
      continue;
    }
    const info = getPassExpirationInfo(pass);
    if (!info.isExpired && info.daysRemaining !== null && info.daysRemaining <= withinDays) {
      results.push({ ...pass, daysRemaining: info.daysRemaining });
    }
  }
  return results;
}

/**
 * Marks that the Day 5–6 upgrade reminder email has been sent to a starter pass holder.
 */
export async function markStarterUpgradeReminderSent(email: string): Promise<boolean> {
  if (!email) return false;
  const normalizedEmail = email.toLowerCase().trim();
  const sentAt = new Date().toISOString();
  const cache = ensureCache();
  const existing = cache.get(normalizedEmail);
  let updated = false;

  if (existing) {
    existing.upgrade_reminder_sent_at = sentAt;
    persistToDisk();
    updated = true;
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const { error } = await supabase
          .from("candidate_passes")
          .update({ upgrade_reminder_sent_at: sentAt })
          .ilike("email", normalizedEmail)
          .eq("status", "active");
        if (error) {
          console.warn("[Candidate Pass Reminder] Supabase update notice:", error.message);
        } else {
          updated = true;
        }
      } catch (err) {
        console.warn("[Candidate Pass Reminder] Supabase update bypassed:", err);
      }
    }
  }

  return updated;
}

/**
 * Updates the last digest sent timestamp for a candidate pass.
 */
export async function updateCandidatePassDigestSent(
  email: string,
  sentAt?: string
): Promise<boolean> {
  if (!email) return false;
  const normalizedEmail = email.toLowerCase().trim();
  const timestamp = sentAt || new Date().toISOString();
  const cache = ensureCache();
  const existing = cache.get(normalizedEmail);
  let updated = false;

  if (existing) {
    existing.last_digest_sent_at = timestamp;
    persistToDisk();
    updated = true;
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const { error } = await supabase
          .from("candidate_passes")
          .update({ last_digest_sent_at: timestamp })
          .ilike("email", normalizedEmail)
          .eq("status", "active");
        if (error) {
          console.warn("[Candidate Pass Digest] Supabase update notice:", error.message);
        } else {
          updated = true;
        }
      } catch (err) {
        console.warn("[Candidate Pass Digest] Supabase update bypassed:", err);
      }
    }
  }

  return updated;
}

/**
 * Updates selected roles, categories, salary preferences, or saved job IDs for a candidate pass.
 */
export async function updateCandidatePassPreferences(
  email: string,
  prefs: {
    target_roles?: string[];
    selected_categories?: string[];
    min_salary?: number;
    preferred_location?: string;
    saved_job_ids?: string[];
  }
): Promise<CandidatePassRecord | null> {
  if (!email) return null;
  const normalizedEmail = email.toLowerCase().trim();
  const cache = ensureCache();
  const existing = cache.get(normalizedEmail);

  const cloudUpdate: Record<string, unknown> = {};
  if (prefs.target_roles !== undefined) cloudUpdate.target_roles = prefs.target_roles;
  if (prefs.selected_categories !== undefined) cloudUpdate.selected_categories = prefs.selected_categories;
  if (prefs.min_salary !== undefined) cloudUpdate.min_salary = prefs.min_salary;
  if (prefs.preferred_location !== undefined) cloudUpdate.preferred_location = prefs.preferred_location;
  if (prefs.saved_job_ids !== undefined) cloudUpdate.saved_job_ids = prefs.saved_job_ids;

  if (existing) {
    if (prefs.target_roles !== undefined) existing.target_roles = prefs.target_roles;
    if (prefs.selected_categories !== undefined) existing.selected_categories = prefs.selected_categories;
    if (prefs.min_salary !== undefined) existing.min_salary = prefs.min_salary;
    if (prefs.preferred_location !== undefined) existing.preferred_location = prefs.preferred_location;
    if (prefs.saved_job_ids !== undefined) existing.saved_job_ids = prefs.saved_job_ids;
    persistToDisk();
  }

  if (Object.keys(cloudUpdate).length > 0 && isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const { error } = await supabase
          .from("candidate_passes")
          .update(cloudUpdate)
          .ilike("email", normalizedEmail)
          .eq("status", "active");
        if (error) {
          console.warn("[Candidate Pass Preferences] Supabase update notice:", error.message);
        }
      } catch (err) {
        console.warn("[Candidate Pass Preferences] Supabase update bypassed:", err);
      }
    }
  }

  return existing || null;
}



