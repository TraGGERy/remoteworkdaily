import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { tsImport } from "tsx/esm/api";

const loadTs = (specifier) => tsImport(specifier, import.meta.url);
const ROOT = process.cwd();

function readFile(relPath) {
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

test("User Preferences Helper: maps workplace, seniority, and location cleanly", async () => {
  const prefs = await loadTs("../lib/user-preferences.ts");

  assert.equal(prefs.mapWorkArrangementToWorkplaceType("remote_global", "Remote Only"), "remote");
  assert.equal(prefs.mapWorkArrangementToWorkplaceType("hybrid_high_pay", "Hybrid"), "hybrid");
  assert.equal(prefs.mapWorkArrangementToWorkplaceType("both", "All Workplaces"), "all");
  assert.equal(prefs.mapWorkArrangementToWorkplaceType("both", "On-Site"), "on-site");

  assert.deepEqual(prefs.mapWorkplaceTypeToProfileFields("remote"), {
    work_arrangement: "remote_global",
    work_type: "Remote Only",
  });
  assert.deepEqual(prefs.mapWorkplaceTypeToProfileFields("all"), {
    work_arrangement: "both",
    work_type: "All Workplaces",
  });

  assert.equal(prefs.mapSeniorityToExperienceLevel("Entry-level"), "entry");
  assert.equal(prefs.mapSeniorityToExperienceLevel("Mid-level"), "mid");
  assert.equal(prefs.mapSeniorityToExperienceLevel("Senior/Lead"), "senior");
  assert.equal(prefs.mapSeniorityToExperienceLevel("Any"), "all");

  assert.equal(prefs.normalizePreferredLocation("Worldwide"), "");
  assert.equal(prefs.normalizePreferredLocation("  United States "), "United States");

  assert.equal(prefs.hasAnySavedPreferences(prefs.DEFAULT_USER_PREFERENCES), false);
  assert.equal(
    prefs.hasAnySavedPreferences({
      ...prefs.DEFAULT_USER_PREFERENCES,
      selectedCategories: ["dev"],
    }),
    true
  );
});

test("Preferences API: /api/user/digest-preferences & /api/user/subscription persist and return full userPreferences", async () => {
  const restore = snapshotFiles([
    "data/user-profiles.json",
    "data/candidate-passes.json",
  ]);
  const email = `jobs-board-prefs-${Date.now()}@example.com`;

  try {
    const digestRoute = await loadTs("../app/api/user/digest-preferences/route.ts");
    const subRoute = await loadTs("../app/api/user/subscription/route.ts");

    const postRes = await digestRoute.POST(
      new Request("http://localhost/api/user/digest-preferences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          selectedCategories: ["dev", "design"],
          min_salary: 120000,
          preferred_location: "Europe",
          workplaceType: "remote",
          experienceLevel: "senior",
        }),
      })
    );
    assert.equal(postRes.status, 200);
    const postJson = await postRes.json();
    assert.deepEqual(postJson.userPreferences, {
      selectedCategories: ["dev", "design"],
      minSalary: 120000,
      preferredLocation: "Europe",
      workplaceType: "remote",
      experienceLevel: "senior",
    });

    const subRes = await subRoute.GET(
      new Request(`http://localhost/api/user/subscription?email=${encodeURIComponent(email)}`)
    );
    assert.equal(subRes.status, 200);
    const subJson = await subRes.json();
    assert.deepEqual(subJson.userPreferences, {
      selectedCategories: ["dev", "design"],
      minSalary: 120000,
      preferredLocation: "Europe",
      workplaceType: "remote",
      experienceLevel: "senior",
    });

    // Updating preferences back to open/all works cleanly (including min_salary = 0 and clearing location)
    const clearRes = await digestRoute.POST(
      new Request("http://localhost/api/user/digest-preferences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          selectedCategories: [],
          min_salary: 0,
          preferred_location: "",
          workplaceType: "all",
          experienceLevel: "all",
        }),
      })
    );
    assert.equal(clearRes.status, 200);
    const clearJson = await clearRes.json();
    assert.deepEqual(clearJson.userPreferences, {
      selectedCategories: [],
      minSalary: 0,
      preferredLocation: "",
      workplaceType: "all",
      experienceLevel: "all",
    });
  } finally {
    restore();
  }
});

test("Jobs Board Route & Signed-In Experience: dedicated /jobs-board has no banners and sign-in redirects there", () => {
  const jobsBoardPage = readFile("app/jobs-board/page.tsx");
  assert.ok(jobsBoardPage.includes('id="jobs-board"'), "/jobs-board must render #jobs-board section");
  assert.ok(jobsBoardPage.includes("JobBoardClient"), "/jobs-board must render JobBoardClient");
  assert.ok(jobsBoardPage.includes("sanitizeJobForPublic"), "/jobs-board must sanitize public jobs so unpaid users only see blurred/masked data");
  assert.ok(jobsBoardPage.includes("showPreferencesBar"), "/jobs-board must enable preferences bar");
  assert.ok(!jobsBoardPage.includes("Find remote jobs not on LinkedIn"), "/jobs-board must not render hero banner");
  assert.ok(!jobsBoardPage.includes("AiSeoKnowledgeSection"), "/jobs-board must not render SEO knowledge section");

  const onboardingFlow = readFile("components/onboarding/onboarding-flow.tsx");
  assert.ok(onboardingFlow.includes("updateUserPreferences"), "Onboarding flow must sync full preferences to /jobs-board");
  assert.ok(onboardingFlow.includes('"/jobs-board"'), "Onboarding flow must route completed users to /jobs-board");

  const homePage = readFile("app/page.tsx");
  assert.ok(homePage.includes("LoggedOutOnly"), "app/page.tsx must wrap marketing sections in LoggedOutOnly");
  assert.ok(homePage.includes("showPreferencesBar"), "app/page.tsx must enable preferences bar on #jobs-board");

  const catchBanner = readFile("components/navigation/catch-emails-banner.tsx");
  assert.ok(catchBanner.includes("isSignedIn"), "CatchEmailsBanner must hide when user is signed in");

  const footer = readFile("components/navigation/footer.tsx");
  assert.ok(footer.includes("LoggedOutOnly"), "Footer must wrap NewsletterSignup in LoggedOutOnly");

  const authProvider = readFile("components/auth/auth-provider.tsx");
  assert.ok(
    authProvider.includes('signInFallbackRedirectUrl="/jobs-board"'),
    "ClerkProvider must default sign-in redirect to /jobs-board"
  );

  const authButtons = readFile("components/auth/auth-buttons.tsx");
  assert.ok(
    authButtons.includes('fallbackRedirectUrl="/jobs-board"'),
    "SignInButton must redirect to /jobs-board"
  );

  const signInPage = readFile("app/sign-in/[[...sign-in]]/page.tsx");
  assert.ok(signInPage.includes('"/jobs-board"'), "/sign-in must redirect to /jobs-board");

  const thanksPage = readFile("app/thanks/page.tsx");
  assert.ok(thanksPage.includes('"/jobs-board"'), "/thanks must redirect and link to /jobs-board");

  const header = readFile("components/navigation/header.tsx");
  assert.ok(header.includes('"/jobs-board"'), "Header must route signed-in users to /jobs-board");
});
