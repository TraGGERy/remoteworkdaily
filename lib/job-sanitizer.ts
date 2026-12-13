import crypto from "crypto";
import { cookies } from "next/headers";
import { auth, currentUser } from "@clerk/nextjs/server";
import { Job } from "./types";
import { getActiveCandidatePass } from "./candidate-passes-repository";

export const SESSION_COOKIE_NAME = "rwd_session";

function getSessionSecret(): string {
  return (
    process.env.CRON_SECRET ||
    process.env.CLERK_SECRET_KEY ||
    "rwd-local-dev-secret"
  );
}

function isClerkConfiguredServer(): boolean {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  return Boolean(
    publishableKey &&
      !publishableKey.includes("placeholder") &&
      (publishableKey.startsWith("pk_test_") || publishableKey.startsWith("pk_live_"))
  );
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function redactEmployerText(text: string, names: Array<string | undefined>): string {
  if (!text) return text;
  let redacted = text;
  for (const rawName of names) {
    const trimmed = typeof rawName === "string" ? rawName.trim() : "";
    if (trimmed.length < 3) continue;
    const pattern = new RegExp(`(?<![a-z0-9])${escapeRegExp(trimmed)}(?![a-z0-9])`, "gi");
    redacted = redacted.replace(pattern, "Verified Employer");
  }
  return redacted;
}

const GENERIC_JOB_BOARD_KEYWORDS = new Set([
  "remote",
  "tech",
  "jobs",
  "hiring",
  "direct",
  "ats",
  "global",
  "work",
  "company",
  "careers",
  "worldwide",
]);

function normalizeAlnum(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function buildEmployerCandidates(names: Array<string | undefined>): Array<{ lower: string; alnum: string; regex: RegExp }> {
  const seen = new Set<string>();
  const candidates: Array<{ lower: string; alnum: string; regex: RegExp }> = [];

  for (const rawName of names) {
    if (typeof rawName !== "string") continue;
    const base = rawName.trim();
    if (!base) continue;

    const strippedSuffix = base
      .replace(/[,\s]+\b(inc|llc|ltd|corp|corporation|co|gmbh|ag|plc|sa|bv)\.?$/i, "")
      .trim();

    for (const candidate of [base, strippedSuffix]) {
      const lower = candidate.toLowerCase().trim();
      if (lower.length < 3 || GENERIC_JOB_BOARD_KEYWORDS.has(lower) || seen.has(lower)) {
        continue;
      }
      seen.add(lower);
      const alnum = normalizeAlnum(lower);
      candidates.push({
        lower,
        alnum,
        regex: new RegExp(`(?<![a-z0-9])${escapeRegExp(lower)}(?![a-z0-9])`, "i"),
      });
    }
  }

  return candidates;
}

function sanitizeTagsForPublic(
  tags: string[] | undefined,
  names: Array<string | undefined>
): string[] {
  const safeTags = Array.isArray(tags) ? tags : [];
  if (safeTags.length === 0) return [];

  const candidates = buildEmployerCandidates(names);
  if (candidates.length === 0) return safeTags;

  return safeTags.filter((tag) => {
    if (typeof tag !== "string") return false;
    const trimmed = tag.trim();
    const lower = trimmed.toLowerCase();
    if (!lower) return false;
    if (GENERIC_JOB_BOARD_KEYWORDS.has(lower)) return true;

    const alnum = normalizeAlnum(lower);
    for (const cand of candidates) {
      if (lower === cand.lower || cand.regex.test(lower)) {
        return false;
      }
      if (
        alnum === cand.alnum ||
        (cand.alnum.length >= 5 && alnum.includes(cand.alnum))
      ) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Deterministic placeholder mask for company names shown to unauthenticated
 * or unpaid users. Never returns the raw company string.
 */
export function maskCompanyName(_company: string): string {
  void _company;
  return "Hidden Company";
}

/**
 * Sanitizes a Job object for public/unpaid payloads so company identity,
 * company website, employer email, agency identity, and direct apply links
 * cannot be scraped from RSC props or public API responses.
 */
export function sanitizeJobForPublic(job: Job): Job {
  const employerNames = [job.company, job.agency];
  return {
    ...job,
    company: maskCompanyName(job.company),
    companySlug: "",
    companyLogo: undefined,
    companyWebsite: undefined,
    employerEmail: undefined,
    agency: job.agency ? maskCompanyName(job.agency) : undefined,
    agencyLogo: undefined,
    tags: sanitizeTagsForPublic(job.tags, employerNames),
    description: redactEmployerText(job.description, employerNames),
    applyUrl: "#unlock-company",
    originalApplyUrl: undefined,
  };
}

/**
 * Creates an HMAC-SHA256 signed session token binding an email address.
 */
export function signSessionEmail(email: string): string {
  const normalized = email.toLowerCase().trim();
  const payload = Buffer.from(normalized, "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

/**
 * Verifies an HMAC-SHA256 signed `rwd_session` cookie value and returns
 * the normalized email if valid, or null if missing/tampered.
 */
export function verifySignedSessionCookie(cookieVal?: string | null): string | null {
  if (!cookieVal || typeof cookieVal !== "string") return null;
  const parts = cookieVal.split(".");
  if (parts.length !== 2) return null;

  const [payload, providedSig] = parts;
  if (!payload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("hex");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const decoded = Buffer.from(payload, "base64url").toString("utf8").toLowerCase().trim();
    if (!decoded || !decoded.includes("@") || decoded.length > 320) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function extractCookieFromHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const eqIdx = pair.indexOf("=");
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    if (key === name) {
      const rawVal = pair.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return null;
}

/**
 * Resolves whether the current request has server-verified active paid access.
 * Checks:
 *  1) Clerk `auth()` -> `currentUser()` verified emails -> `getActiveCandidatePass`
 *  2) Verified HMAC-SHA256 signed `rwd_session` cookie -> `getActiveCandidatePass`
 *
 * Never trusts unsigned `rwd_user_email` cookies in production, and never trusts
 * `isPro=true` query parameters or headers.
 */
export async function resolveServerPaidAccess(request?: Request): Promise<boolean> {
  // 1. Check Clerk authenticated session when Clerk is configured
  if (isClerkConfiguredServer()) {
    try {
      const { userId } = await auth();
      if (userId) {
        const user = await currentUser();
        const emails = new Set<string>();
        if (user?.primaryEmailAddress?.emailAddress) {
          emails.add(user.primaryEmailAddress.emailAddress.toLowerCase().trim());
        }
        for (const entry of user?.emailAddresses || []) {
          if (entry.emailAddress) {
            emails.add(entry.emailAddress.toLowerCase().trim());
          }
        }
        for (const email of emails) {
          const pass = await getActiveCandidatePass(email);
          if (pass && pass.status === "active") {
            return true;
          }
        }
      }
    } catch {
      // Ignore Clerk context errors outside middleware/request lifecycle
    }
  }

  // 2. Check HMAC-signed `rwd_session` cookie
  let sessionCookieVal: string | null = null;
  if (request) {
    sessionCookieVal = extractCookieFromHeader(request.headers.get("cookie"), SESSION_COOKIE_NAME);
  }
  if (!sessionCookieVal) {
    try {
      const cookieStore = await cookies();
      sessionCookieVal = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
    } catch {
      sessionCookieVal = null;
    }
  }

  const verifiedEmail = verifySignedSessionCookie(sessionCookieVal);
  if (verifiedEmail) {
    const pass = await getActiveCandidatePass(verifiedEmail);
    if (pass && pass.status === "active") {
      return true;
    }
  }

  return false;
}

export interface VerifiedRequestAuth {
  clerkUserId: string | null;
  verifiedClerkEmail: string | null;
  ownedClerkEmails: Set<string>;
  verifiedSessionEmail: string | null;
}

/**
 * Resolves the caller's verified identity from either a Clerk session
 * or an HMAC-SHA256 signed `rwd_session` cookie.
 */
export async function resolveVerifiedRequestAuth(request?: Request): Promise<VerifiedRequestAuth> {
  let clerkUserId: string | null = null;
  let verifiedClerkEmail: string | null = null;
  const ownedClerkEmails = new Set<string>();

  if (isClerkConfiguredServer()) {
    try {
      const authResult = await auth();
      clerkUserId = authResult?.userId || null;
      if (clerkUserId) {
        const user = await currentUser();
        const primary = user?.primaryEmailAddress?.emailAddress?.toLowerCase().trim() || null;
        if (primary) {
          verifiedClerkEmail = primary;
          ownedClerkEmails.add(primary);
        }
        for (const entry of user?.emailAddresses || []) {
          const addr = entry.emailAddress?.toLowerCase().trim();
          if (addr) {
            ownedClerkEmails.add(addr);
            if (!verifiedClerkEmail) {
              verifiedClerkEmail = addr;
            }
          }
        }
      }
    } catch {
      // Ignore Clerk context errors outside middleware/request lifecycle
    }
  }

  let sessionCookieVal: string | null = null;
  if (request) {
    sessionCookieVal = extractCookieFromHeader(request.headers.get("cookie"), SESSION_COOKIE_NAME);
  }
  if (!sessionCookieVal) {
    try {
      const cookieStore = await cookies();
      sessionCookieVal = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
    } catch {
      sessionCookieVal = null;
    }
  }

  const verifiedSessionEmail = verifySignedSessionCookie(sessionCookieVal);

  return {
    clerkUserId,
    verifiedClerkEmail,
    ownedClerkEmails,
    verifiedSessionEmail,
  };
}
