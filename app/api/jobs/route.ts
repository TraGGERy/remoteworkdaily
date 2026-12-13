import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAllJobs, filterJobs } from "@/lib/jobs-repository";
import { FilterState } from "@/lib/types";
import { normalizeCategoryIds } from "@/lib/constants";
import { canSyncInterval } from "@/lib/sync-tracker";
import { runDailyJobIngestionPipeline } from "@/lib/scrapers/orchestrator";
import {
  resolveServerPaidAccess,
  sanitizeJobForPublic,
  extractCookieFromHeader,
  SESSION_COOKIE_NAME,
} from "@/lib/job-sanitizer";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

let isBackgroundSyncing = false;

export async function GET(request?: Request) {
  const searchParams = request ? new URL(request.url).searchParams : new URLSearchParams();

  const shouldSync = searchParams.get("sync") === "true";
  const shouldRefresh = shouldSync || searchParams.get("refresh") === "true" || searchParams.has("_t");

  // Lock down sync=true behind CRON_SECRET to stop unauthenticated 60s scrape DoS
  let isAuthorizedSync = false;
  if (shouldSync) {
    const cronSecret = process.env.CRON_SECRET?.trim();
    const authHeader = request?.headers.get("authorization") || "";
    const providedSecret =
      authHeader.replace(/^Bearer\s+/i, "").trim() ||
      request?.headers.get("x-cron-secret")?.trim() ||
      searchParams.get("secret")?.trim() ||
      "";
    isAuthorizedSync = Boolean(cronSecret && providedSecret && providedSecret === cronSecret);
    if (!isAuthorizedSync) {
      return NextResponse.json(
        { error: "Unauthorized: valid CRON_SECRET required for sync=true" },
        { status: 401 }
      );
    }
  }

  const idParam = searchParams.get("id")?.trim() || "";
  const query = searchParams.get("search") || searchParams.get("query") || "";
  const company = searchParams.get("company") || "";
  const location = searchParams.get("location") || "";
  const category = searchParams.get("category") || "";
  const categoriesParam = searchParams.get("categories") || "";
  const categories = categoriesParam ? normalizeCategoryIds(categoriesParam.split(",")) : [];
  const minSalary = Number(searchParams.get("salary")) || 0;
  const benefits = searchParams.get("benefits") ? searchParams.get("benefits")!.split(",") : [];
  const tags = searchParams.get("tags") ? searchParams.get("tags")!.split(",") : [];
  const sortBy = (searchParams.get("sort") as FilterState["sortBy"]) || "default";
  const freshness = (searchParams.get("freshness") as FilterState["freshness"]) || "all";
  const experienceParam = searchParams.get("experience");
  const experienceLevel: FilterState["experienceLevel"] =
    experienceParam === "entry" || experienceParam === "mid" || experienceParam === "senior"
      ? experienceParam
      : "all";
  const directAtsOnly = searchParams.get("directAtsOnly") === "true" || searchParams.get("direct") === "true";
  const transparentPayOnly = searchParams.get("transparent") === "true";
  const worldwideOnly = searchParams.get("worldwide") === "true";
  const lowCompetitionOnly = searchParams.get("lowcomp") === "true";
  const publicSectorOnly = searchParams.get("public_sector") === "true";
  const sector = (searchParams.get("sector") as FilterState["sector"]) || "all";
  const eligibility = (searchParams.get("eligibility") as FilterState["eligibility"]) || "all";
  const languageReq = (searchParams.get("language_req") as FilterState["languageReq"]) || "all";
  const deadlineUrgency = (searchParams.get("deadline") as FilterState["deadlineUrgency"]) || "all";
  const workplace = (searchParams.get("workplace") as FilterState["workplaceType"]) || undefined;
  const tasksOnly =
    searchParams.get("tasksOnly") === "true" ||
    category === "tasks" ||
    (categories.length === 1 && categories[0] === "tasks");
  const taskType = searchParams.get("taskType") || undefined;

  // 1. Explicit authorized on-demand sync (requires valid CRON_SECRET)
  if (shouldSync && isAuthorizedSync && !isBackgroundSyncing) {
    isBackgroundSyncing = true;
    try {
      await runDailyJobIngestionPipeline({ force: true, targetCount: 1500 });
    } catch (err) {
      console.warn("[Jobs API] Explicit on-demand sync error:", err);
    } finally {
      isBackgroundSyncing = false;
    }
  } else if (!isBackgroundSyncing && !process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
    // 2. Stale-While-Revalidate (local / VM environments only)
    const intervalCheck = canSyncInterval(false);
    if (intervalCheck.allowed) {
      isBackgroundSyncing = true;
      runDailyJobIngestionPipeline({ force: false, targetCount: 1500 })
        .catch((err) => console.warn("[Jobs API] Background auto-sync notice:", err))
        .finally(() => {
          isBackgroundSyncing = false;
        });
    }
  }

  const hasPaidAccess = await resolveServerPaidAccess(request);

  const cookieHeader = request?.headers.get("cookie") || null;
  let hasAuthCookie = Boolean(
    extractCookieFromHeader(cookieHeader, SESSION_COOKIE_NAME) ||
      extractCookieFromHeader(cookieHeader, "__session") ||
      extractCookieFromHeader(cookieHeader, "rwd_user_email")
  );
  if (!hasAuthCookie) {
    try {
      const jar = await cookies();
      hasAuthCookie = Boolean(
        jar.get(SESSION_COOKIE_NAME)?.value ||
          jar.get("__session")?.value ||
          jar.get("rwd_user_email")?.value
      );
    } catch {
      // Outside Next request context
    }
  }

  const cacheControlHeader =
    hasPaidAccess || Boolean(idParam) || hasAuthCookie
      ? "private, no-store"
      : shouldSync || shouldRefresh
      ? "no-cache, no-store, must-revalidate"
      : "public, s-maxage=21600, stale-while-revalidate=86400";

  const allJobs = getAllJobs(shouldRefresh || isAuthorizedSync);

  if (idParam) {
    const matchedJob = allJobs.find((j) => j.id === idParam);
    const jobsPayload = matchedJob
      ? [hasPaidAccess ? matchedJob : sanitizeJobForPublic(matchedJob)]
      : [];
    return NextResponse.json(
      {
        count: jobsPayload.length,
        total: jobsPayload.length,
        page: 1,
        limit: 1,
        totalPages: jobsPayload.length > 0 ? 1 : 0,
        jobs: jobsPayload,
        syncedAt: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": cacheControlHeader,
        },
      }
    );
  }

  // Bandwidth & latency optimization: paginate results (default 50, max 250)
  const pageParam = searchParams.get("page");
  const limitParam = searchParams.get("limit");
  const page = Math.max(1, Number(pageParam) || 1);
  const limit = limitParam ? Math.min(Math.max(1, Number(limitParam)), 250) : 50;

  // Prevent unauthenticated/unpaid callers from enumerating jobs by company name
  if (!hasPaidAccess && company.trim() !== "") {
    if (searchParams.get("countOnly") === "true") {
      return NextResponse.json(
        { count: 0, total: 0, syncedAt: new Date().toISOString() },
        {
          headers: {
            "Cache-Control": cacheControlHeader,
          },
        }
      );
    }
    return NextResponse.json(
      {
        count: 0,
        total: 0,
        page,
        limit,
        totalPages: 0,
        jobs: [],
        syncedAt: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": cacheControlHeader,
        },
      }
    );
  }

  // Filter on sanitized jobs when !hasPaidAccess so ?search= cannot match hidden company/agency/description leaks
  const jobsPool = hasPaidAccess ? allJobs : allJobs.map(sanitizeJobForPublic);

  const filtered = filterJobs(jobsPool, {
    query,
    company,
    location,
    category,
    categories,
    workplaceType: workplace,
    minSalary,
    benefits,
    tags,
    sortBy,
    freshness,
    experienceLevel,
    directAtsOnly,
    transparentPayOnly,
    worldwideOnly,
    lowCompetitionOnly,
    publicSectorOnly,
    sector,
    eligibility,
    languageReq,
    deadlineUrgency,
    tasksOnly,
    taskType,
  });

  // Lightweight mode for UI counters (e.g. onboarding "N matching jobs") — avoids shipping the full payload
  if (searchParams.get("countOnly") === "true") {
    return NextResponse.json(
      { count: filtered.length, total: filtered.length, syncedAt: new Date().toISOString() },
      {
        headers: {
          "Cache-Control": cacheControlHeader,
        },
      }
    );
  }

  const offset = (page - 1) * limit;
  const paginatedJobs = filtered.slice(offset, offset + limit);

  return NextResponse.json(
    {
      count: filtered.length,
      total: filtered.length,
      page,
      limit,
      totalPages: Math.ceil(filtered.length / limit),
      jobs: paginatedJobs,
      syncedAt: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": cacheControlHeader,
      },
    }
  );
}
