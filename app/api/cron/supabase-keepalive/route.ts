import { NextResponse } from "next/server";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { sendTelegramNotification } from "@/lib/telegram";

export const dynamic = "force-dynamic";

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

function getSupabaseProjectRef(): string | null {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const match = rawUrl.match(/^https?:\/\/([a-z0-9-]+)\.supabase\.co/i);
  return match ? match[1] : null;
}

/**
 * Automated Supabase Keep-Alive & Health Heartbeat
 *
 * Prevents Supabase Free-tier projects from auto-pausing after 7 days of inactivity
 * by running a lightweight PostgreSQL SELECT query daily via Vercel Cron and GitHub Actions.
 * Sends an immediate Telegram admin alert if Supabase becomes unreachable or paused.
 */
export async function GET(request: Request) {
  return handleKeepAlive(request);
}

export async function POST(request: Request) {
  return handleKeepAlive(request);
}

async function handleKeepAlive(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startedAt = Date.now();
  const timestamp = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        status: "unconfigured",
        error: "Supabase credentials are not configured.",
        timestamp,
      },
      { status: 503 }
    );
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      {
        ok: false,
        status: "client_unavailable",
        error: "Unable to initialize Supabase client.",
        timestamp,
      },
      { status: 503 }
    );
  }

  try {
    // Lightweight SELECT against public.jobs (readable by both anon/publishable and service_role keys)
    // Counts as real PostgreSQL database activity to reset Supabase's 7-day inactivity timer.
    const { data, error } = await supabase
      .from("jobs")
      .select("id")
      .limit(1);

    const latencyMs = Date.now() - startedAt;

    if (error) {
      await notifyKeepAliveFailure(error.message, latencyMs);
      return NextResponse.json(
        {
          ok: false,
          status: "query_error",
          error: error.message,
          latencyMs,
          timestamp,
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      status: "healthy",
      rowsSampled: Array.isArray(data) ? data.length : 0,
      latencyMs,
      timestamp,
    });
  } catch (err: unknown) {
    const latencyMs = Date.now() - startedAt;
    const message = err instanceof Error ? err.message : String(err);
    await notifyKeepAliveFailure(message, latencyMs);
    return NextResponse.json(
      {
        ok: false,
        status: "unreachable",
        error: message,
        latencyMs,
        timestamp,
      },
      { status: 503 }
    );
  }
}

async function notifyKeepAliveFailure(errorMessage: string, latencyMs: number) {
  const projectRef = getSupabaseProjectRef();
  const dashboardUrl = projectRef
    ? `https://supabase.com/dashboard/project/${projectRef}`
    : "https://supabase.com/dashboard";

  await sendTelegramNotification(
    `🚨 <b>Supabase Keep-Alive Failed!</b>\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `⚠️ <b>Error:</b> ${errorMessage}\n` +
      `⏱ <b>Latency:</b> ${latencyMs}ms\n` +
      `🗄️ <b>Action:</b> Check if the Supabase database is paused and restore it.\n` +
      `🔗 <a href="${dashboardUrl}">Open Supabase Dashboard</a>`
  ).catch(() => {});
}
