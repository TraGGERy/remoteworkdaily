import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { tsImport } from "tsx/esm/api";

const loadTs = (specifier) => tsImport(specifier, import.meta.url);

const ROOT = process.cwd();

function readWorkspaceFile(relPath) {
  const fullPath = path.join(ROOT, relPath);
  assert.ok(fs.existsSync(fullPath), `${relPath} must exist`);
  return fs.readFileSync(fullPath, "utf8");
}

function snapshotFiles(relPaths) {
  const snapshots = new Map();
  for (const rel of relPaths) {
    const full = path.join(ROOT, rel);
    snapshots.set(full, fs.existsSync(full) ? fs.readFileSync(full, "utf8") : null);
  }
  return () => {
    for (const [full, content] of snapshots.entries()) {
      if (content === null) {
        if (fs.existsSync(full)) fs.unlinkSync(full);
      } else {
        fs.writeFileSync(full, content, "utf8");
      }
    }
  };
}

function extractCookieValue(headers, cookieName) {
  const rawCookies =
    typeof headers.getSetCookie === "function"
      ? headers.getSetCookie()
      : headers.get("set-cookie")
      ? [headers.get("set-cookie")]
      : [];
  for (const entry of rawCookies) {
    if (!entry) continue;
    const match = entry.match(new RegExp(`(?:^|,\\s*)${cookieName}=([^;]+)`));
    if (match) return { value: match[1], raw: entry };
  }
  return null;
}

// ============================================================================
// 1. lib/job-sanitizer.ts — Masking, Sanitization & Signed Cookie Verification
// ============================================================================

test("Job Sanitizer: maskCompanyName & sanitizeJobForPublic mask sensitive employer fields deterministically", async () => {
  assert.ok(fs.existsSync(path.join(ROOT, "lib/job-sanitizer.ts")), "lib/job-sanitizer.ts must exist");
  const sanitizer = await loadTs("../lib/job-sanitizer.ts");

  assert.equal(typeof sanitizer.maskCompanyName, "function", "must export maskCompanyName");
  assert.equal(typeof sanitizer.sanitizeJobForPublic, "function", "must export sanitizeJobForPublic");
  assert.equal(typeof sanitizer.resolveServerPaidAccess, "function", "must export resolveServerPaidAccess");

  const masked1 = sanitizer.maskCompanyName("Stripe");
  const masked2 = sanitizer.maskCompanyName("Stripe");
  assert.equal(typeof masked1, "string");
  assert.ok(masked1.length > 0, "masked company name must be non-empty");
  assert.equal(masked1, masked2, "maskCompanyName must be deterministic");
  assert.ok(!masked1.toLowerCase().includes("stripe"), "maskCompanyName must never leak raw company name");

  const emptyMasked = sanitizer.maskCompanyName("");
  assert.equal(typeof emptyMasked, "string");
  assert.ok(emptyMasked.length > 0, "maskCompanyName must handle empty input safely");

  const sampleJob = {
    id: "job-sanitizer-1",
    slug: "senior-platform-engineer",
    title: "Senior Platform Engineer",
    company: "Acme Robotics Inc",
    companySlug: "acme-robotics-inc",
    companyLogo: "https://cdn.example.com/acme.png",
    companyWebsite: "https://acme.example.com",
    employerEmail: "hiring@acme.example.com",
    verified: true,
    featured: true,
    sticky: false,
    location: "Worldwide",
    workplaceType: "remote",
    category: "dev",
    tags: ["TypeScript", "Next.js"],
    benefits: ["401k", "async"],
    salaryMin: 140000,
    salaryMax: 185000,
    salaryCurrency: "USD",
    description: "Build distributed systems.",
    applyUrl: "https://boards.greenhouse.io/acmerobotics/jobs/123",
    postedAt: new Date().toISOString(),
    viewsCount: 42,
    appliesCount: 3,
    source: "ats",
    atsProvider: "greenhouse",
    isDirectCompanyPost: true,
    isTask: false,
    isPublicSector: false,
  };

  const sanitized = sanitizer.sanitizeJobForPublic(sampleJob);

  assert.equal(sanitized.company, sanitizer.maskCompanyName("Acme Robotics Inc"));
  assert.ok(!sanitized.company.toLowerCase().includes("acme"), "sanitized company must not contain raw company name");
  assert.equal(sanitized.companySlug, "");
  assert.equal(sanitized.companyLogo, undefined);
  assert.equal(sanitized.companyWebsite, undefined);
  assert.equal(sanitized.employerEmail, undefined);
  assert.equal(sanitized.applyUrl, "#unlock-company");

  // Safe public metadata must remain intact
  assert.equal(sanitized.id, sampleJob.id);
  assert.equal(sanitized.slug, sampleJob.slug);
  assert.equal(sanitized.title, sampleJob.title);
  assert.equal(sanitized.location, sampleJob.location);
  assert.equal(sanitized.workplaceType, sampleJob.workplaceType);
  assert.equal(sanitized.category, sampleJob.category);
  assert.deepEqual(sanitized.tags, sampleJob.tags);
  assert.deepEqual(sanitized.benefits, sampleJob.benefits);
  assert.equal(sanitized.salaryMin, sampleJob.salaryMin);
  assert.equal(sanitized.salaryMax, sampleJob.salaryMax);
  assert.equal(sanitized.salaryCurrency, sampleJob.salaryCurrency);
  assert.equal(sanitized.postedAt, sampleJob.postedAt);
  assert.equal(sanitized.viewsCount, sampleJob.viewsCount);
  assert.equal(sanitized.appliesCount, sampleJob.appliesCount);
  assert.equal(sanitized.source, sampleJob.source);
  assert.equal(sanitized.atsProvider, sampleJob.atsProvider);
  assert.equal(sanitized.isDirectCompanyPost, sampleJob.isDirectCompanyPost);
  assert.equal(sanitized.isTask, sampleJob.isTask);
  assert.equal(sanitized.isPublicSector, sampleJob.isPublicSector);

  // Must not mutate source object
  assert.equal(sampleJob.company, "Acme Robotics Inc");
  assert.equal(sampleJob.applyUrl, "https://boards.greenhouse.io/acmerobotics/jobs/123");
});

test("Job Sanitizer & Session: resolveServerPaidAccess verifies signed rwd_session and rejects forged/unsigned cookies in production", async () => {
  assert.ok(fs.existsSync(path.join(ROOT, "lib/job-sanitizer.ts")), "lib/job-sanitizer.ts must exist");
  assert.ok(fs.existsSync(path.join(ROOT, "app/api/user/session/route.ts")), "app/api/user/session/route.ts must exist");

  const passesRepo = await loadTs("../lib/candidate-passes-repository.ts");
  const sessionRoute = await loadTs("../app/api/user/session/route.ts");

  const restoreDisk = snapshotFiles([
    "data/candidate-passes.json",
    "data/user-profiles.json",
    "data/subscribers.json",
    "data/candidate-leads.json",
  ]);
  const prevNodeEnv = process.env.NODE_ENV;
  const paidEmail = `sanitizer-paid-${Date.now()}@example.com`;
  const unpaidEmail = `sanitizer-unpaid-${Date.now()}@example.com`;

  try {
    // Seed active pass on disk BEFORE loading job-sanitizer so its module-level cache loads the seeded pass
    await passesRepo.saveCandidatePass({
      email: paidEmail,
      amount: 9.99,
      currency: "USD",
      status: "active",
      plan: "monthly",
    });

    const sanitizer = await loadTs("../lib/job-sanitizer.ts");

    // 1. Unauthenticated / query-param spoofing / header spoofing must fail
    assert.equal(await sanitizer.resolveServerPaidAccess(new Request("http://localhost/api/jobs")), false);
    assert.equal(
      await sanitizer.resolveServerPaidAccess(
        new Request("http://localhost/api/jobs?isPro=true", {
          headers: { "x-is-pro": "true", "x-pro": "1" },
        })
      ),
      false
    );

    // 2. Mint real signed rwd_session cookies via POST /api/user/session
    const unpaidLoginRes = await sessionRoute.POST(
      new Request("http://localhost/api/user/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: unpaidEmail }),
      })
    );
    assert.equal(unpaidLoginRes.status, 200);
    const unpaidCookie = extractCookieValue(unpaidLoginRes.headers, "rwd_session");
    assert.ok(unpaidCookie && unpaidCookie.value, "POST /api/user/session must issue rwd_session cookie");
    assert.match(unpaidCookie.raw, /HttpOnly/i, "rwd_session must be HttpOnly");
    assert.match(unpaidCookie.raw, /SameSite=Lax/i, "rwd_session must set SameSite=Lax");
    assert.match(unpaidCookie.raw, /Path=\//i, "rwd_session must set Path=/");

    // 3. Valid signed session WITHOUT active pass must return false
    assert.equal(
      await sanitizer.resolveServerPaidAccess(
        new Request("http://localhost/api/jobs", {
          headers: { cookie: `rwd_session=${unpaidCookie.value}` },
        })
      ),
      false
    );

    // 4. Valid signed session WITH active pass must return true
    const paidLoginRes = await sessionRoute.POST(
      new Request("http://localhost/api/user/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: paidEmail }),
      })
    );
    assert.equal(paidLoginRes.status, 200);
    const sessionCookie = extractCookieValue(paidLoginRes.headers, "rwd_session");
    assert.ok(sessionCookie && sessionCookie.value);

    const paidReq = new Request("http://localhost/api/jobs", {
      headers: { cookie: `rwd_session=${sessionCookie.value}` },
    });
    assert.equal(await sanitizer.resolveServerPaidAccess(paidReq), true);

    // 5. Tampered / forged rwd_session cookies must be rejected even when email has an active pass
    const lastChar = sessionCookie.value.slice(-1);
    const tamperedValue = sessionCookie.value.slice(0, -1) + (lastChar === "a" ? "b" : "a");
    assert.equal(
      await sanitizer.resolveServerPaidAccess(
        new Request("http://localhost/api/jobs", {
          headers: { cookie: `rwd_session=${tamperedValue}` },
        })
      ),
      false,
      "tampered rwd_session signature must be rejected"
    );

    assert.equal(
      await sanitizer.resolveServerPaidAccess(
        new Request("http://localhost/api/jobs", {
          headers: { cookie: `rwd_session=${encodeURIComponent(paidEmail)}` },
        })
      ),
      false,
      "unsigned plain email in rwd_session must be rejected"
    );

    // 6. Production security invariant: unsigned rwd_user_email cookie must NEVER be trusted in production
    process.env.NODE_ENV = "production";
    assert.equal(
      await sanitizer.resolveServerPaidAccess(
        new Request("http://localhost/api/jobs", {
          headers: { cookie: `rwd_user_email=${encodeURIComponent(paidEmail)}` },
        })
      ),
      false,
      "unsigned rwd_user_email cookie must be rejected when NODE_ENV=production"
    );
    assert.equal(
      await sanitizer.resolveServerPaidAccess(
        new Request("http://localhost/api/jobs", {
          headers: { cookie: `rwd_session=${sessionCookie.value}` },
        })
      ),
      true,
      "valid HMAC-signed rwd_session must remain valid in production"
    );

    // 7. DELETE /api/user/session clears auth & onboarding cookies
    if (typeof sessionRoute.DELETE === "function") {
      const logoutRes = await sessionRoute.DELETE();
      const rawSetCookies =
        typeof logoutRes.headers.getSetCookie === "function"
          ? logoutRes.headers.getSetCookie().join("\n")
          : logoutRes.headers.get("set-cookie") || "";
      for (const name of ["rwd_session", "rwd_user_email", "onboarding_completed", "rwd_onboarding_completed"]) {
        assert.ok(rawSetCookies.includes(name), `DELETE /api/user/session must clear ${name}`);
      }
    }
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
    await passesRepo.deleteCandidatePass(paidEmail).catch(() => {});
    restoreDisk();
  }
});

// ============================================================================
// 2. Unified Category Taxonomy & Daily Latest-First Job Sorting
// ============================================================================

test("Categories: normalizeCategoryIds maps labels, aliases, and IDs consistently", async () => {
  const constants = await loadTs("../lib/constants.ts");
  assert.equal(typeof constants.normalizeCategoryIds, "function", "lib/constants.ts must export normalizeCategoryIds");

  const normalized = constants.normalizeCategoryIds([
    "Developer",
    "dev",
    "DEV",
    "Marketing",
    "Design",
    "Executive",
    "Sales & BD",
    "Customer Support",
    "Ops & DevOps",
    "Finance",
    "AI & Machine Learning",
    "all",
    "",
  ]);

  assert.ok(Array.isArray(normalized));
  for (const expected of ["dev", "marketing", "design", "exec", "sales", "support", "ops", "finance"]) {
    assert.ok(normalized.includes(expected), `normalized categories should include '${expected}'`);
  }
  assert.ok(!normalized.includes("all"), "'all' must be excluded from normalized category IDs");
  assert.equal(new Set(normalized).size, normalized.length, "normalized category IDs must be deduplicated");

  const productMapped = constants.normalizeCategoryIds(["Product"]);
  assert.ok(
    productMapped.some((id) => id === "ops" || id === "dev"),
    "Product alias should map to canonical ops or dev category ID"
  );
});

test("filterJobs: supports multi-category (categories[]) filtering and preserves task exclusion", async () => {
  const { filterJobs } = await loadTs("../lib/filter-jobs.ts");
  const now = Date.now();
  const iso = (offsetMs) => new Date(now + offsetMs).toISOString();

  const fixtureJobs = [
    {
      id: "dev-1",
      slug: "dev-1",
      title: "Senior Full Stack Engineer",
      company: "Alpha",
      companySlug: "alpha",
      location: "Worldwide",
      category: "dev",
      tags: ["React", "TypeScript"],
      benefits: [],
      salaryCurrency: "USD",
      description: "Build apps",
      applyUrl: "https://example.com/1",
      postedAt: iso(-3600_000),
      viewsCount: 10,
      appliesCount: 1,
      source: "ats",
    },
    {
      id: "mkt-1",
      slug: "mkt-1",
      title: "Growth Marketing Lead",
      company: "Beta",
      companySlug: "beta",
      location: "Worldwide",
      category: "marketing",
      tags: ["SEO", "Growth"],
      benefits: [],
      salaryCurrency: "USD",
      description: "Drive growth",
      applyUrl: "https://example.com/2",
      postedAt: iso(-7200_000),
      viewsCount: 10,
      appliesCount: 1,
      source: "ats",
    },
    {
      id: "fin-1",
      slug: "fin-1",
      title: "Senior Accountant",
      company: "Gamma",
      companySlug: "gamma",
      location: "US",
      category: "finance",
      tags: ["Tax"],
      benefits: [],
      salaryCurrency: "USD",
      description: "Close books",
      applyUrl: "https://example.com/3",
      postedAt: iso(-1800_000),
      viewsCount: 10,
      appliesCount: 1,
      source: "ats",
    },
    {
      id: "task-1",
      slug: "task-1",
      title: "Software Developer RLHF Annotation Task",
      company: "Delta",
      companySlug: "delta",
      location: "Worldwide",
      category: "tasks",
      isTask: true,
      tags: ["rlhf", "coding"],
      benefits: [],
      salaryCurrency: "USD",
      description: "Micro-task",
      applyUrl: "https://example.com/4",
      postedAt: iso(-900_000),
      viewsCount: 10,
      appliesCount: 1,
      source: "direct",
    },
  ];

  const multi = filterJobs(fixtureJobs, { categories: ["dev", "marketing"] });
  const multiIds = multi.map((j) => j.id);
  assert.ok(multiIds.includes("dev-1"), "multi-category must include dev job");
  assert.ok(multiIds.includes("mkt-1"), "multi-category must include marketing job");
  assert.ok(!multiIds.includes("fin-1"), "multi-category must exclude unrelated finance job");
  assert.ok(!multiIds.includes("task-1"), "multi-category must exclude task jobs unless tasks is selected");

  const withTasks = filterJobs(fixtureJobs, { categories: ["tasks"] });
  assert.deepEqual(
    withTasks.map((j) => j.id),
    ["task-1"],
    "selecting tasks category must surface task jobs"
  );
});

test("filterJobs: prioritizes today's newest jobs ahead of older sticky jobs and demotes anomalous far-future dates", async () => {
  const { filterJobs } = await loadTs("../lib/filter-jobs.ts");
  const now = Date.now();
  const hour = 3600 * 1000;
  const day = 24 * hour;

  const mkJob = (id, postedAt, sticky = false) => ({
    id,
    slug: id,
    title: `Remote Role ${id}`,
    company: `Company ${id}`,
    companySlug: `company-${id}`,
    location: "Worldwide",
    category: "dev",
    tags: ["React"],
    benefits: [],
    salaryCurrency: "USD",
    description: "Role description",
    applyUrl: `https://example.com/${id}`,
    postedAt,
    sticky,
    viewsCount: 5,
    appliesCount: 1,
    source: "ats",
  });

  const fixtureJobs = [
    mkJob("old-sticky", new Date(now - 4 * day).toISOString(), true),
    mkJob("old-regular", new Date(now - 2 * day).toISOString(), false),
    mkJob("today-older", new Date(now - 5 * hour).toISOString(), false),
    mkJob("today-newest", new Date(now - 1 * hour).toISOString(), false),
    mkJob("near-future-test", new Date(now + 2 * hour).toISOString(), false),
    mkJob("far-future-anomaly", new Date(now + 30 * day).toISOString(), false),
    mkJob("invalid-date", "not-a-valid-date", false),
  ];

  for (const sortBy of ["default", "date"]) {
    const sorted = filterJobs(fixtureJobs, { sortBy });
    const ids = sorted.map((j) => j.id);

    const idxNearFuture = ids.indexOf("near-future-test");
    const idxTodayNewest = ids.indexOf("today-newest");
    const idxTodayOlder = ids.indexOf("today-older");
    const idxOldSticky = ids.indexOf("old-sticky");
    const idxOldRegular = ids.indexOf("old-regular");
    const idxFarFuture = ids.indexOf("far-future-anomaly");
    const idxInvalid = ids.indexOf("invalid-date");

    assert.ok(idxTodayNewest < idxTodayOlder, `[${sortBy}] newest today job must rank ahead of older today job`);
    assert.ok(idxTodayNewest < idxOldSticky, `[${sortBy}] today's non-sticky job must rank ahead of older sticky job`);
    assert.ok(idxTodayOlder < idxOldSticky, `[${sortBy}] today's jobs must rank ahead of older sticky job`);
    if (sortBy === "default") {
      assert.ok(idxOldSticky < idxOldRegular, `[${sortBy}] older sticky job should still rank ahead of older regular job`);
    } else {
      assert.ok(idxOldRegular < idxOldSticky, `[${sortBy}] pure date sort ranks newer older job (-2d) ahead of older sticky job (-4d)`);
    }
    assert.ok(idxNearFuture < idxOldRegular, `[${sortBy}] valid near-future test date (+2h) must work and outrank old posts`);
    assert.ok(idxTodayNewest < idxFarFuture, `[${sortBy}] far-future anomaly (+30d) must NOT hijack top rank`);
    assert.ok(idxOldRegular < idxFarFuture, `[${sortBy}] far-future anomaly (+30d) must be demoted below valid current postings`);
    assert.ok(idxOldRegular < idxInvalid, `[${sortBy}] invalid timestamp must be demoted below valid postings`);
  }
});

// ============================================================================
// 3. /api/jobs — Sanitization, ?categories=, ?id=, and Cache-Control
// ============================================================================

test("GET /api/jobs: sanitizes public payloads, supports ?categories & ?id, and sets private no-store on auth/id queries", async () => {
  const apiRoute = await loadTs("../app/api/jobs/route.ts");
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1"; // Prevent background scraping side-effects during test

  try {
    // Public unauthenticated request
    const pubRes = await apiRoute.GET(new Request("http://localhost/api/jobs?limit=3"));
    assert.equal(pubRes.status, 200);
    const pubJson = await pubRes.json();
    assert.ok(Array.isArray(pubJson.jobs) && pubJson.jobs.length > 0, "GET /api/jobs must return jobs");

    const firstJob = pubJson.jobs[0];
    assert.equal(firstJob.applyUrl, "#unlock-company", "unauthenticated /api/jobs must mask applyUrl");
    assert.equal(firstJob.companyLogo, undefined, "unauthenticated /api/jobs must omit companyLogo");
    assert.equal(firstJob.employerEmail, undefined, "unauthenticated /api/jobs must omit employerEmail");

    // ?id= lookup must return Cache-Control: private, no-store
    const idRes = await apiRoute.GET(new Request(`http://localhost/api/jobs?id=${encodeURIComponent(firstJob.id)}`));
    assert.equal(idRes.status, 200);
    assert.equal(
      idRes.headers.get("cache-control"),
      "private, no-store",
      "GET /api/jobs?id=... must return Cache-Control: private, no-store"
    );
    const idJson = await idRes.json();
    assert.equal(idJson.jobs.length, 1);
    assert.equal(idJson.jobs[0].id, firstJob.id);

    // Request carrying auth/session cookie must return Cache-Control: private, no-store
    for (const cookieHeader of ["rwd_session=fake-token", "__session=fake-clerk", "rwd_user_email=test@example.com"]) {
      const authCookieRes = await apiRoute.GET(
        new Request("http://localhost/api/jobs?limit=2", {
          headers: { cookie: cookieHeader },
        })
      );
      assert.equal(
        authCookieRes.headers.get("cache-control"),
        "private, no-store",
        `GET /api/jobs with ${cookieHeader.split("=")[0]} cookie must set Cache-Control: private, no-store`
      );
    }

    // Multi-category ?categories=dev,marketing
    const catRes = await apiRoute.GET(new Request("http://localhost/api/jobs?categories=dev,marketing&limit=5"));
    assert.equal(catRes.status, 200);
    const catJson = await catRes.json();
    assert.ok(Array.isArray(catJson.jobs), "GET /api/jobs?categories=... must return jobs array");
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});

// ============================================================================
// 4. Static & Structural Contracts Across Blurring, Onboarding & Auth
// ============================================================================

test("Static Contracts: HeroJobPreview, JobRow, JobDetailDrawer, GatedApplyAction enforce active-plan company blurring", () => {
  // HeroJobPreview
  const heroPreview = readWorkspaceFile("components/landing/hero-job-preview.tsx");
  assert.ok(
    heroPreview.includes("hasActiveSubscription") &&
      (heroPreview.includes("blur-") || heroPreview.includes("CompanyNameGate")),
    "HeroJobPreview must blur company names when !hasActiveSubscription"
  );
  assert.ok(
    heroPreview.includes("openUpgradeModal") || heroPreview.includes("/pro") || heroPreview.includes("/onboarding"),
    "HeroJobPreview must surface conversion/upgrade CTA"
  );

  const homePage = readWorkspaceFile("app/page.tsx");
  assert.ok(homePage.includes("HeroJobPreview"), "app/page.tsx must render HeroJobPreview");
  assert.ok(homePage.includes("sanitizeJobForPublic"), "app/page.tsx must sanitize SSR job props via sanitizeJobForPublic");

  // JobRow
  const jobRow = readWorkspaceFile("components/job-board/job-row.tsx");
  assert.ok(jobRow.includes('import Link from "next/link"'), "JobRow must preserve Next.js Link");
  assert.ok(jobRow.includes("href={`/jobs/${job.id}/${job.slug}`}"), "JobRow must preserve crawlable job link");
  assert.ok(jobRow.includes("isEarlyAccess"), "JobRow must preserve Early Access badge check");
  assert.ok(
    !jobRow.includes("const isLockedEarlyAccess = isEarlyAccess && !hasActiveSubscription"),
    "JobRow must blur company names for ALL jobs when !hasActiveSubscription, not only <6h early access"
  );
  assert.ok(
    jobRow.includes("!hasActiveSubscription") && (jobRow.includes("blur-") || jobRow.includes("CompanyNameGate")),
    "JobRow must gate company name & logo behind !hasActiveSubscription"
  );

  // JobDetailDrawer
  const drawer = readWorkspaceFile("components/job-board/job-detail-drawer.tsx");
  assert.ok(
    drawer.includes("!hasActiveSubscription") && (drawer.includes("blur-") || drawer.includes("CompanyNameGate")),
    "JobDetailDrawer must blur company name when !hasActiveSubscription"
  );

  // GatedApplyAction
  const gatedApply = readWorkspaceFile("components/job-board/gated-apply-action.tsx");
  assert.ok(gatedApply.includes("if (hasActiveSubscription) {"), "GatedApplyAction must preserve if (hasActiveSubscription) {");
  assert.ok(
    gatedApply.includes("#unlock-company") || gatedApply.includes("openUpgradeModal"),
    "GatedApplyAction must gate #unlock-company / unpaid state with upgrade CTA"
  );
});

test("Static Contracts: /jobs/[slug]/[jobSlug], /companies/[slug], and /dashboard tracker enforce blurring & access states", () => {
  // /jobs/[slug]/[jobSlug]
  const jobDetailPage = readWorkspaceFile("app/jobs/[slug]/[jobSlug]/page.tsx");
  assert.ok(jobDetailPage.includes("generateMetadata"), "/jobs/[slug]/[jobSlug] must preserve generateMetadata");
  assert.ok(jobDetailPage.includes("application/ld+json"), "/jobs/[slug]/[jobSlug] must preserve JSON-LD");
  assert.ok(
    jobDetailPage.includes("sanitizeJobForPublic") || jobDetailPage.includes("resolveServerPaidAccess"),
    "/jobs/[slug]/[jobSlug] must sanitize public job payload"
  );
  assert.ok(
    jobDetailPage.includes("CompanyNameGate") || jobDetailPage.includes("blur-"),
    "/jobs/[slug]/[jobSlug] must render blurred company gate in UI"
  );

  // /companies/[slug]
  const companyHubPage = readWorkspaceFile("app/companies/[slug]/page.tsx");
  assert.ok(companyHubPage.includes("generateMetadata"), "/companies/[slug] must preserve generateMetadata");
  assert.ok(companyHubPage.includes("Organization"), "/companies/[slug] must preserve Organization schema");
  assert.ok(
    companyHubPage.includes("CompanyNameGate") || companyHubPage.includes("blur-"),
    "/companies/[slug] must gate visible company names/headings"
  );
  assert.ok(
    companyHubPage.includes("sanitizeJobForPublic"),
    "/companies/[slug] must pass sanitized initialJobs to JobBoardClient"
  );

  // /dashboard
  const dashboardPage = readWorkspaceFile("app/dashboard/page.tsx");
  assert.ok(
    dashboardPage.includes("isOnboardingCompleted") && dashboardPage.includes("/onboarding"),
    "/dashboard must redirect signed-in un-onboarded users to /onboarding"
  );
  assert.ok(
    dashboardPage.includes("ROLE_CATEGORIES"),
    "/dashboard must use canonical ROLE_CATEGORIES for account preferences"
  );
  assert.ok(
    dashboardPage.includes("blur-") && dashboardPage.includes("hasActiveSubscription"),
    "/dashboard tracker must blur company names when !hasActiveSubscription"
  );
});

test("Static Contracts: CandidateOnboardingModal, app/api/jobs, app/layout.tsx & middleware.ts", () => {
  // CandidateOnboardingModal must never mark onboarding completed on visitor dismiss/skip
  const modal = readWorkspaceFile("components/job-board/candidate-onboarding-modal.tsx");
  assert.ok(
    !modal.includes("markOnboardingCompleted("),
    "CandidateOnboardingModal must NOT call markOnboardingCompleted() on anonymous visitor dismiss"
  );
  assert.ok(
    modal.includes("rwd_visitor_modal_dismissed"),
    "CandidateOnboardingModal must track visitor dismissal with rwd_visitor_modal_dismissed"
  );

  // /api/jobs static checks
  const jobsApi = readWorkspaceFile("app/api/jobs/route.ts");
  assert.ok(jobsApi.includes("private, no-store"), "/api/jobs must enforce Cache-Control: private, no-store");
  assert.ok(jobsApi.includes("sanitizeJobForPublic"), "/api/jobs must use sanitizeJobForPublic");
  assert.ok(jobsApi.includes("resolveServerPaidAccess"), "/api/jobs must use resolveServerPaidAccess");

  // app/layout.tsx must not double-wrap AppAuthProvider in unconditional ClerkProvider
  const rootLayout = readWorkspaceFile("app/layout.tsx");
  assert.ok(
    !rootLayout.includes("<ClerkProvider>"),
    "app/layout.tsx must not unconditionally wrap AppAuthProvider in <ClerkProvider>"
  );

  // middleware.ts preserved symbols
  const middleware = readWorkspaceFile("middleware.ts");
  assert.ok(middleware.includes("isProtectedRoute"), "middleware.ts must preserve isProtectedRoute");
  assert.ok(middleware.includes('"/dashboard(.*)"'), 'middleware.ts must preserve "/dashboard(.*)"');
  assert.ok(!middleware.includes("await auth.protect()"), "middleware.ts must not call await auth.protect()");
});

// ============================================================================
// 5. Gate 2 Security & Robustness Regressions
// ============================================================================

test("Job Sanitizer: masks agency, clears agencyLogo, and redacts company mentions in description", async () => {
  const sanitizer = await loadTs("../lib/job-sanitizer.ts");
  const jobWithAgency = {
    id: "job-agency-redact-1",
    slug: "staff-backend-engineer",
    title: "Staff Backend Engineer",
    company: "Northstar Labs",
    companySlug: "northstar-labs",
    companyLogo: "https://cdn.example.com/northstar.png",
    companyWebsite: "https://northstar.example.com",
    employerEmail: "talent@northstar.example.com",
    agency: "Apex Recruiting Partners",
    agencyLogo: "https://cdn.example.com/apex.png",
    verified: true,
    location: "Worldwide",
    workplaceType: "remote",
    category: "dev",
    tags: ["Go", "Postgres"],
    benefits: ["401k"],
    salaryCurrency: "USD",
    description:
      "Join Northstar Labs (represented by Apex Recruiting Partners) to scale Northstar Labs APIs.",
    applyUrl: "https://boards.greenhouse.io/northstarlabs/jobs/999",
    originalApplyUrl: "https://northstar.example.com/careers/999",
    postedAt: new Date().toISOString(),
    viewsCount: 12,
    appliesCount: 1,
    source: "ats",
  };

  const sanitized = sanitizer.sanitizeJobForPublic(jobWithAgency);
  assert.equal(sanitized.agency, sanitizer.maskCompanyName("Apex Recruiting Partners"));
  assert.ok(!String(sanitized.agency).toLowerCase().includes("apex"));
  assert.equal(sanitized.agencyLogo, undefined);
  assert.equal(sanitized.originalApplyUrl, undefined);
  assert.ok(
    !sanitized.description.toLowerCase().includes("northstar labs"),
    `sanitized description must redact job.company (got: ${sanitized.description})`
  );
  assert.ok(
    !sanitized.description.toLowerCase().includes("apex recruiting partners"),
    `sanitized description must redact job.agency (got: ${sanitized.description})`
  );
  assert.ok(sanitized.description.includes("Verified Employer"));
});

test("GET /api/jobs: unauthenticated ?company= returns 0 jobs and ?search= does not leak hidden company names", async () => {
  const apiRoute = await loadTs("../app/api/jobs/route.ts");
  const { getAllJobs } = await loadTs("../lib/jobs-repository.ts");
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";

  try {
    const allJobs = getAllJobs();
    const probeJob = allJobs.find((j) => {
      const c = (j.company || "").trim();
      if (c.length < 5) return false;
      const lower = c.toLowerCase();
      const inTitle = (j.title || "").toLowerCase().includes(lower);
      const inTags = Array.isArray(j.tags) && j.tags.some((t) => t.toLowerCase().includes(lower));
      const inLoc = (j.location || "").toLowerCase().includes(lower);
      return !inTitle && !inTags && !inLoc;
    });
    assert.ok(probeJob, "Expected a job with a distinctive company name not in title/tags/location");

    const companyRes = await apiRoute.GET(
      new Request(`http://localhost/api/jobs?company=${encodeURIComponent(probeJob.company)}`)
    );
    assert.equal(companyRes.status, 200);
    const companyJson = await companyRes.json();
    assert.equal(companyJson.count, 0, "unauthenticated ?company= must return count 0");
    assert.deepEqual(companyJson.jobs, [], "unauthenticated ?company= must return empty jobs array");

    const searchRes = await apiRoute.GET(
      new Request(`http://localhost/api/jobs?search=${encodeURIComponent(probeJob.company)}&limit=50`)
    );
    assert.equal(searchRes.status, 200);
    const searchJson = await searchRes.json();
    const leakedIds = (searchJson.jobs || []).map((j) => j.id);
    assert.ok(
      !leakedIds.includes(probeJob.id),
      `unauthenticated ?search=${probeJob.company} must not surface job ${probeJob.id} via hidden company name`
    );
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});

test("filterJobs: handles undefined tags/benefits safely across filters and sortBy: 'benefits'", async () => {
  const { filterJobs } = await loadTs("../lib/filter-jobs.ts");
  const sparseJobs = [
    {
      id: "sparse-1",
      slug: "sparse-1",
      title: "Platform Engineer",
      company: "Sparse Corp",
      companySlug: "sparse-corp",
      location: "Worldwide",
      category: "dev",
      tags: undefined,
      benefits: undefined,
      salaryCurrency: "USD",
      description: "Build systems",
      applyUrl: "https://example.com/sparse-1",
      postedAt: new Date().toISOString(),
      viewsCount: 1,
      appliesCount: 0,
      source: "ats",
    },
    {
      id: "sparse-2",
      slug: "sparse-2",
      title: "Product Designer",
      company: "Rich Corp",
      companySlug: "rich-corp",
      location: "Worldwide",
      category: "design",
      tags: ["Figma"],
      benefits: ["401k", "async"],
      salaryCurrency: "USD",
      description: "Design systems",
      applyUrl: "https://example.com/sparse-2",
      postedAt: new Date().toISOString(),
      viewsCount: 2,
      appliesCount: 0,
      source: "ats",
    },
  ];

  assert.doesNotThrow(() => {
    const byTag = filterJobs(sparseJobs, { tags: ["Figma"] });
    assert.deepEqual(byTag.map((j) => j.id), ["sparse-2"]);

    const byBenefit = filterJobs(sparseJobs, { benefits: ["401k"] });
    assert.deepEqual(byBenefit.map((j) => j.id), ["sparse-2"]);

    const byCat = filterJobs(sparseJobs, { categories: ["dev"] });
    assert.deepEqual(byCat.map((j) => j.id), ["sparse-1"]);

    const sortedBenefits = filterJobs(sparseJobs, { sortBy: "benefits" });
    assert.deepEqual(sortedBenefits.map((j) => j.id), ["sparse-2", "sparse-1"]);
  });
});

test("User API validation & auth: onboarding and digest-preferences return 400 on malformed payloads and 401 in production", async () => {
  const onboardingRoute = await loadTs("../app/api/user/onboarding/route.ts");
  const digestRoute = await loadTs("../app/api/user/digest-preferences/route.ts");
  const prevNodeEnv = process.env.NODE_ENV;

  try {
    // Malformed JSON -> 400
    const badJsonOnb = await onboardingRoute.POST(
      new Request("http://localhost/api/user/onboarding", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{not-json",
      })
    );
    assert.equal(badJsonOnb.status, 400);

    const badJsonDigest = await digestRoute.POST(
      new Request("http://localhost/api/user/digest-preferences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{not-json",
      })
    );
    assert.equal(badJsonDigest.status, 400);

    // Non-object JSON body -> 400
    const arrayOnb = await onboardingRoute.POST(
      new Request("http://localhost/api/user/onboarding", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(["invalid"]),
      })
    );
    assert.equal(arrayOnb.status, 400);

    const arrayDigest = await digestRoute.POST(
      new Request("http://localhost/api/user/digest-preferences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify("invalid"),
      })
    );
    assert.equal(arrayDigest.status, 400);

    // Non-string email on digest-preferences -> 400
    const nonStrEmailDigest = await digestRoute.POST(
      new Request("http://localhost/api/user/digest-preferences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: 12345 }),
      })
    );
    assert.equal(nonStrEmailDigest.status, 400);

    // Production guard: unauthenticated body.email on POST /api/user/onboarding -> 401 and NO rwd_session cookie
    process.env.NODE_ENV = "production";
    const prodUnauthOnb = await onboardingRoute.POST(
      new Request("http://localhost/api/user/onboarding", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "victim@example.com",
          onboardingCompleted: true,
        }),
      })
    );
    assert.equal(prodUnauthOnb.status, 401, "NODE_ENV=production must reject unauthenticated body.email with 401");
    assert.equal(
      extractCookieValue(prodUnauthOnb.headers, "rwd_session"),
      null,
      "Rejected production onboarding request must not set rwd_session cookie"
    );
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
  }
});

test("Static Contracts: /companies directory gates company names & logos via maskCompanyName", () => {
  const companiesPage = readWorkspaceFile("app/companies/page.tsx");
  assert.ok(companiesPage.includes("maskCompanyName"), "app/companies/page.tsx must use maskCompanyName");
  assert.ok(
    !companiesPage.includes("companyName={company.name}"),
    "app/companies/page.tsx must NOT serialize raw companyName={company.name}"
  );
  assert.ok(
    !companiesPage.includes("companyLogo={company.logo}"),
    "app/companies/page.tsx must NOT serialize raw companyLogo={company.logo}"
  );
});

test("Job Sanitizer: strips employer & agency names (including legal-suffix forms) from tags and prevents ?search= tag leaks", async () => {
  const sanitizer = await loadTs("../lib/job-sanitizer.ts");
  const { filterJobs } = await loadTs("../lib/filter-jobs.ts");
  const apiRoute = await loadTs("../app/api/jobs/route.ts");
  const { getAllJobs } = await loadTs("../lib/jobs-repository.ts");

  const taggedJob = {
    id: "job-tags-redact-1",
    slug: "principal-frontend-engineer",
    title: "Principal Frontend Engineer",
    company: "Northstar Labs, Inc.",
    companySlug: "northstar-labs",
    agency: "Apex Recruiting Partners LLC",
    location: "Worldwide",
    workplaceType: "remote",
    category: "dev",
    tags: [
      "TypeScript",
      "Next.js",
      "Northstar Labs",
      "Northstar Labs, Inc.",
      "northstarlabs",
      "Apex Recruiting Partners",
      "Apex Recruiting Partners LLC",
    ],
    benefits: ["401k"],
    salaryCurrency: "USD",
    description: "Build web interfaces.",
    applyUrl: "https://boards.greenhouse.io/northstarlabs/jobs/555",
    postedAt: new Date().toISOString(),
    viewsCount: 5,
    appliesCount: 0,
    source: "ats",
  };

  const sanitized = sanitizer.sanitizeJobForPublic(taggedJob);
  assert.deepEqual(
    sanitized.tags,
    ["TypeScript", "Next.js"],
    `sanitizeJobForPublic must strip company/agency names (incl. legal-suffix forms) from tags while preserving unrelated tags (got ${JSON.stringify(sanitized.tags)})`
  );

  // Searching sanitized public jobs by hidden company name must not match via stripped company tags
  const searchMatches = filterJobs([sanitized], { query: "Northstar Labs" });
  assert.equal(searchMatches.length, 0, "sanitized job must not match ?search= via stripped company tags");

  // End-to-end check on real catalog jobs:
  // 1) sanitizeJobForPublic strips raw company tags from real catalog jobs
  // 2) GET /api/jobs?search=<company> does not match via hidden company tags
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  try {
    const allJobs = getAllJobs();
    const realTaggedJob = allJobs.find((j) => {
      const c = (j.company || "").trim();
      if (c.length < 5) return false;
      const lower = c.toLowerCase();
      return Array.isArray(j.tags) && j.tags.some((t) => t.toLowerCase() === lower);
    });
    if (realTaggedJob) {
      const sanitizedReal = sanitizer.sanitizeJobForPublic(realTaggedJob);
      assert.ok(
        !sanitizedReal.tags.some((t) => t.toLowerCase() === realTaggedJob.company.trim().toLowerCase()),
        `sanitizeJobForPublic must strip real company tag "${realTaggedJob.company}" from ${realTaggedJob.id}`
      );
    }

    const probeSearchJob = allJobs.find((j) => {
      const c = (j.company || "").trim();
      if (c.length < 5) return false;
      const lower = c.toLowerCase();
      const sanitizedDesc = (sanitizer.sanitizeJobForPublic(j).description || "").toLowerCase();
      return (
        !(j.title || "").toLowerCase().includes(lower) &&
        !(j.location || "").toLowerCase().includes(lower) &&
        !sanitizedDesc.includes(lower)
      );
    });

    assert.ok(probeSearchJob, "Expected a catalog job whose sanitized public fields do not contain its company name");
    const searchRes = await apiRoute.GET(
      new Request(`http://localhost/api/jobs?search=${encodeURIComponent(probeSearchJob.company)}&limit=100`)
    );
    assert.equal(searchRes.status, 200);
    const searchJson = await searchRes.json();
    const matchedIds = (searchJson.jobs || []).map((j) => j.id);
    assert.ok(
      !matchedIds.includes(probeSearchJob.id),
      `unauthenticated GET /api/jobs?search=${probeSearchJob.company} must not return job ${probeSearchJob.id} via hidden company tags`
    );
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }
});
