import { NextResponse } from "next/server";
import { runWinBackLeadRecovery } from "@/lib/winback-service";
import { getUnconvertedLeads } from "@/lib/candidate-leads-repository";

export const dynamic = "force-dynamic";

/**
 * Enforces CRON_SECRET authorization.
 * Fails closed in production and on all non-local hosts (including when CRON_SECRET is unset).
 */
function isCronAuthorized(request: Request): boolean {
  const { searchParams } = new URL(request.url);
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  const providedKey = searchParams.get("key");

  const host = (request.headers.get("host") || "").toLowerCase();
  const isLocalHost =
    host === "localhost" ||
    host.startsWith("localhost:") ||
    host === "127.0.0.1" ||
    host.startsWith("127.0.0.1:");
  const isProduction = process.env.NODE_ENV === "production";
  const hasValidSecret = Boolean(
    cronSecret &&
      (authHeader === `Bearer ${cronSecret}` || providedKey === cronSecret)
  );

  if (isProduction || !isLocalHost) {
    return hasValidSecret;
  }

  return !cronSecret || hasValidSecret;
}

/**
 * Win-Back Lead Recovery Campaign Endpoint
 *
 * GET /api/cron/winback - Lists unconverted leads (requires CRON_SECRET in prod / non-local hosts)
 * POST /api/cron/winback - Dispatches personalized recovery digests to unconverted leads
 */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const leads = getUnconvertedLeads();

  return NextResponse.json({
    success: true,
    totalUnconvertedLeads: leads.length,
    leads: leads.slice(0, 50).map((l) => ({
      email: l.email,
      source: l.source,
      status: l.status,
      targetRoles: l.target_roles,
      createdAt: l.created_at,
    })),
  });
}

export async function POST(request: Request) {
  try {
    if (!isCronAuthorized(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const dryRun = searchParams.get("dryRun") === "true";
    const limit = searchParams.get("limit") ? parseInt(searchParams.get("limit")!, 10) : undefined;

    const stats = await runWinBackLeadRecovery({ dryRun, limit });
    return NextResponse.json({
      success: true,
      ...stats,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
