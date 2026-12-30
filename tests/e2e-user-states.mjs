import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { execSync, spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const EXPLICIT_BASE_URL = process.env.BASE_URL ? process.env.BASE_URL.replace(/\/$/, "") : "";
const DEFAULT_BASE_URL = EXPLICIT_BASE_URL || "http://localhost:3000";
const AUTO_START_SERVER = process.env.AUTO_START_SERVER !== "false";

async function loadPlaywright() {
  for (const pkg of ["playwright", "playwright-core"]) {
    try {
      return await import(pkg);
    } catch {
      // try next
    }
  }

  // Try global npm root
  try {
    const globalRoot = execSync("npm root -g", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
    for (const pkg of ["playwright", "playwright-core"]) {
      const entry = path.join(globalRoot, pkg, "index.mjs");
      if (fs.existsSync(entry)) {
        return await import(pathToFileURL(entry).href);
      }
    }
  } catch {
    // ignore
  }

  // Try npx cache (common when npx playwright was used without adding to package.json)
  const npxDirs = [
    path.join(process.env.LOCALAPPDATA || "", "npm-cache", "_npx"),
    path.join(os.homedir(), ".npm", "_npx"),
  ];
  for (const npxRoot of npxDirs) {
    if (!npxRoot || !fs.existsSync(npxRoot)) continue;
    for (const sub of fs.readdirSync(npxRoot)) {
      const candidate = path.join(npxRoot, sub, "node_modules", "playwright", "index.mjs");
      if (fs.existsSync(candidate)) {
        return await import(pathToFileURL(candidate).href);
      }
    }
  }

  throw new Error(
    "Playwright package not found. Install playwright or run via npx playwright."
  );
}

async function launchBrowser(chromium) {
  try {
    return await chromium.launch({ headless: true });
  } catch (err) {
    for (const channel of ["chrome", "msedge"]) {
      try {
        return await chromium.launch({ headless: true, channel });
      } catch {
        // try next channel
      }
    }
    throw err;
  }
}

async function isServerReachable(url) {
  try {
    const res = await fetch(`${url}/api/jobs?countOnly=true`, {
      signal: AbortSignal.timeout(2500),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function isPortAvailable(port) {
  const canBind = (host) =>
    new Promise((resolve) => {
      const srv = net.createServer();
      srv.unref();
      srv.once("error", () => resolve(false));
      srv.listen(host ? { port, host } : { port }, () => {
        srv.close(() => resolve(true));
      });
    });

  // Next.js listens on "::" / all interfaces by default; verify both default and 127.0.0.1
  if (!(await canBind(undefined))) return false;
  if (!(await canBind("127.0.0.1"))) return false;
  return true;
}

async function getEphemeralPort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      srv.close((closeErr) => {
        if (closeErr) reject(closeErr);
        else resolve(port);
      });
    });
  });
}

async function ensureServerRunning() {
  let targetUrl = DEFAULT_BASE_URL;
  if (await isServerReachable(targetUrl)) {
    return { serverProcess: null, startedHere: false, baseUrl: targetUrl };
  }

  const parsed = new URL(targetUrl);
  const isLocal = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
  if (!AUTO_START_SERVER || !isLocal) {
    throw new Error(`No server reachable at ${targetUrl} and AUTO_START_SERVER is disabled or non-local.`);
  }

  let port = Number(parsed.port || "3000");
  if (!EXPLICIT_BASE_URL && !(await isPortAvailable(port))) {
    port = await getEphemeralPort();
    targetUrl = `http://localhost:${port}`;
    console.log(`[E2E] Port 3000 is occupied by an unrelated process. Binding ephemeral local port ${port}...`);
  }

  console.log(`[E2E] No server detected at ${targetUrl}. Starting Next.js dev server on port ${port}...`);

  const isWin = process.platform === "win32";
  const child = isWin
    ? spawn("cmd.exe", ["/c", "npx", "next", "dev", "-p", String(port)], {
        cwd: process.cwd(),
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, NODE_ENV: "development" },
      })
    : spawn("npx", ["next", "dev", "-p", String(port)], {
        cwd: process.cwd(),
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, NODE_ENV: "development" },
      });

  let logs = "";
  child.stdout?.on("data", (d) => {
    logs += d.toString();
  });
  child.stderr?.on("data", (d) => {
    logs += d.toString();
  });

  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Next.js dev server exited prematurely (${child.exitCode}):\n${logs.slice(-1500)}`);
    }
    if (await isServerReachable(targetUrl)) {
      console.log(`[E2E] Dev server ready at ${targetUrl}`);
      return { serverProcess: child, startedHere: true, baseUrl: targetUrl };
    }
    await new Promise((r) => setTimeout(r, 1000));
  }

  try {
    child.kill("SIGTERM");
  } catch {}
  throw new Error(`Timed out waiting for Next.js dev server at ${targetUrl}:\n${logs.slice(-1500)}`);
}

async function stopServer(serverProcess) {
  if (!serverProcess) return;
  if (process.platform === "win32" && serverProcess.pid) {
    try {
      execSync(`taskkill /PID ${serverProcess.pid} /T /F`, { stdio: "ignore" });
    } catch {}
  } else {
    try {
      serverProcess.kill("SIGTERM");
    } catch {}
  }
}

async function countVisibleBlurredElements(page) {
  return page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll("*"));
    let count = 0;
    for (const el of nodes) {
      const style = window.getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0 || style.display === "none" || style.visibility === "hidden") {
        continue;
      }
      const hasBlurFilter = style.filter && style.filter.includes("blur(") && !style.filter.includes("blur(0");
      const hasBlurClass = typeof el.className === "string" && /\bblur-\[/.test(el.className);
      if (hasBlurFilter || hasBlurClass) {
        count++;
      }
    }
    return count;
  });
}

async function assertUpgradeCtaVisible(page, label) {
  const hasUpgradeCta = await page.evaluate(() => {
    const text = (document.body.innerText || "").toLowerCase();
    return (
      text.includes("unlock") ||
      text.includes("upgrade") ||
      text.includes("subscribe") ||
      text.includes("direct ats") ||
      text.includes("get started") ||
      text.includes("sign up")
    );
  });
  assert.ok(hasUpgradeCta, `${label}: conversion/upgrade CTA must be visible`);
}

async function assertCompanyRenderedUnblurred(page, expectedCompany, label) {
  await page
    .waitForFunction(
      (companyName) =>
        (document.body.innerText || "").toLowerCase().includes(companyName.trim().toLowerCase()),
      expectedCompany,
      { timeout: 15000 }
    )
    .catch(() => {});

  const result = await page.evaluate((companyName) => {
    const needle = companyName.trim().toLowerCase();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const matches = [];
    let node;
    while ((node = walker.nextNode())) {
      const txt = (node.nodeValue || "").trim().toLowerCase();
      if (!txt || !txt.includes(needle)) continue;
      const el = node.parentElement;
      if (!el) continue;
      const style = window.getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0 || style.display === "none") continue;
      const isBlurred =
        (style.filter && style.filter.includes("blur(") && !style.filter.includes("blur(0")) ||
        (typeof el.className === "string" && /\bblur-\[/.test(el.className));
      matches.push({ text: node.nodeValue?.trim(), isBlurred, filter: style.filter });
    }
    return matches;
  }, expectedCompany);

  assert.ok(
    result.length > 0,
    `${label}: expected real company name "${expectedCompany}" to be visibly rendered`
  );
  assert.ok(
    result.some((m) => !m.isBlurred),
    `${label}: company name "${expectedCompany}" must render unblurred (matches: ${JSON.stringify(result)})`
  );
}

async function run() {
  const { chromium } = await loadPlaywright();
  const { serverProcess, startedHere, baseUrl } = await ensureServerRunning();
  const browser = await launchBrowser(chromium);

  const testEmail = `e2e-careerhound-${Date.now()}@example.com`;
  let sampleJobHref = "";
  let sampleJobId = "";
  let savedJobId = "";

  try {
    // =========================================================================
    // STATE (a): Unauthenticated Visitor
    // =========================================================================
    console.log("[E2E] Verifying State (a): Unauthenticated Visitor...");
    const anonContext = await browser.newContext();
    const anonPage = await anonContext.newPage();

    await anonPage.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    assert.ok(!anonPage.url().includes("/sign-in") && !anonPage.url().includes("/onboarding"), "State (a): / must not redirect to sign-in or onboarding");

    const homeBlurCount = await countVisibleBlurredElements(anonPage);
    assert.ok(homeBlurCount >= 2, `State (a): / hero & job board must show blurred companies (found ${homeBlurCount})`);
    await assertUpgradeCtaVisible(anonPage, "State (a) /");

    // Capture a real job link from the board
    const firstJobAnchor = anonPage.locator('a[href^="/jobs/"]').first();
    await firstJobAnchor.waitFor({ state: "visible", timeout: 15000 });
    sampleJobHref = (await firstJobAnchor.getAttribute("href")) || "";
    assert.ok(sampleJobHref.startsWith("/jobs/"), `Expected valid /jobs/... link, got "${sampleJobHref}"`);
    sampleJobId = sampleJobHref.split("/")[2] || "";

    // Interactive category selection on / for unauthenticated visitor
    const marketingApiPromise = anonPage.waitForResponse(
      (res) =>
        res.url().includes("/api/jobs") &&
        (res.url().includes("marketing") || res.url().includes("categories")),
      { timeout: 15000 }
    );

    const marketingChip = anonPage.locator('button[data-category-chip="marketing"]').first();
    await marketingChip.waitFor({ state: "visible", timeout: 10000 });
    await anonPage.waitForFunction(
      () => {
        const el = document.querySelector('button[data-category-chip="marketing"]');
        return Boolean(el && Object.keys(el).some((k) => k.startsWith("__reactProps")));
      },
      undefined,
      { timeout: 15000 }
    );
    await marketingChip.click();

    const mktRes = await marketingApiPromise;
    assert.equal(mktRes.status(), 200, "State (a): interactive category filter API call must return 200");
    await anonPage.waitForFunction(
      () =>
        window.location.search.includes("categories=marketing") ||
        window.location.search.includes("category=marketing"),
      undefined,
      { timeout: 10000 }
    );
    assert.ok(
      anonPage.url().includes("categories=marketing") || anonPage.url().includes("category=marketing"),
      `State (a): URL must include categories=marketing or category=marketing (got ${anonPage.url()})`
    );

    const filteredFirstJob = anonPage.locator('a[href^="/jobs/"]').first();
    await filteredFirstJob.waitFor({ state: "visible", timeout: 10000 });
    const filteredJobCount = await anonPage.locator('a[href^="/jobs/"]').count();
    assert.ok(filteredJobCount >= 1, `State (a): Marketing category filter must render visible job listings (found ${filteredJobCount})`);

    // /jobs/[slug]/[jobSlug] while unauthenticated
    await anonPage.goto(`${baseUrl}${sampleJobHref}`, { waitUntil: "networkidle" });
    assert.ok(anonPage.url().includes("/jobs/"), "State (a): /jobs/[slug]/[jobSlug] must be accessible without login wall");
    const detailBlurCount = await countVisibleBlurredElements(anonPage);
    assert.ok(detailBlurCount >= 1, "State (a): /jobs/[slug]/[jobSlug] must blur company name");
    await assertUpgradeCtaVisible(anonPage, "State (a) /jobs/[slug]/[jobSlug]");

    // /dashboard must block unauthenticated visitors and redirect to /sign-in
    await anonPage.goto(`${baseUrl}/dashboard`, { waitUntil: "networkidle" });
    assert.ok(
      anonPage.url().includes("/sign-in"),
      `State (a): /dashboard must redirect unauthenticated visitors to /sign-in (got ${anonPage.url()})`
    );
    await anonContext.close();
    console.log("[E2E] State (a) passed.");

    // =========================================================================
    // STATE (b): Signed-In, Not Onboarded
    // =========================================================================
    console.log("[E2E] Verifying State (b): Signed-In, Not Onboarded...");
    const userContext = await browser.newContext();
    const userPage = await userContext.newPage();

    await userPage.goto(`${baseUrl}/sign-in`, { waitUntil: "networkidle" });
    const demoHeading = userPage.locator("h1", { hasText: /Sign in to Remote Work Daily/i }).first();
    const demoEmailInput = userPage.locator('input[type="email"]').first();
    const demoSubmitBtn = userPage.locator('button[type="submit"]:not([aria-hidden="true"])').first();
    if (
      (await demoHeading.isVisible().catch(() => false)) &&
      (await demoEmailInput.isVisible().catch(() => false)) &&
      (await demoSubmitBtn.isVisible().catch(() => false))
    ) {
      await demoEmailInput.fill(testEmail);
      await demoSubmitBtn.click();
      await userPage.waitForTimeout(800);
    } else {
      // Fallback when Clerk widget is mounted: establish verified server email session via /api/user/session
      const sessionRes = await userPage.evaluate(async (email) => {
        const res = await fetch("/api/user/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        localStorage.setItem("remotework_user_email", email);
        return { ok: res.ok, status: res.status };
      }, testEmail);
      assert.equal(sessionRes.status, 200, "POST /api/user/session must return 200");
    }

    // Visiting /dashboard when signed-in & NOT onboarded must redirect to /onboarding
    await userPage.goto(`${baseUrl}/dashboard`, { waitUntil: "domcontentloaded" });
    await userPage.waitForURL(/\/onboarding/, { timeout: 15000 });
    assert.ok(userPage.url().includes("/onboarding"), "State (b): signed-in un-onboarded user visiting /dashboard must redirect to /onboarding");

    // Complete onboarding selecting categories dev & marketing
    await userPage.locator("h1").first().waitFor({ state: "visible", timeout: 15000 });
    await userPage.locator('button[data-category-id="dev"]').first().waitFor({ state: "visible", timeout: 15000 });
    await userPage.waitForFunction(
      () => {
        const el = document.querySelector('button[data-category-id="dev"]');
        return Boolean(el && Object.keys(el).some((k) => k.startsWith("__reactProps")));
      },
      undefined,
      { timeout: 15000 }
    );
    await userPage.locator('button[data-category-id="dev"]').first().click();
    await userPage.locator('button[data-category-id="marketing"]').first().click();

    // Advance through steps 1..13
    let reachedPaywall = false;
    for (let step = 0; step < 15; step++) {
      const skipBtn = userPage.locator("button", { hasText: /Skip for now/i }).first();
      if (await skipBtn.isVisible().catch(() => false)) {
        // Verify paid-plan conversion CTAs appear on the onboarding paywall
        const checkoutCta = userPage.locator('[data-ml-goal="checkout_click"]').first();
        assert.ok(await checkoutCta.isVisible(), "State (b): onboarding paywall must surface paid-plan conversion CTA");
        const onboardingSavePromise = userPage.waitForResponse(
          (res) => {
            if (!res.url().includes("/api/user/onboarding") || res.request().method() !== "POST") {
              return false;
            }
            try {
              const payload = res.request().postDataJSON();
              return payload?.onboardingCompleted === true;
            } catch {
              return false;
            }
          },
          { timeout: 20000 }
        );
        await skipBtn.click();
        const onboardingSaveRes = await onboardingSavePromise;
        assert.equal(onboardingSaveRes.status(), 200, "State (b): completing onboarding must persist via POST /api/user/onboarding (200)");
        await userPage.waitForURL(
          (u) => u.pathname === "/jobs-board" || u.pathname === "/",
          { timeout: 15000 }
        );
        reachedPaywall = true;
        break;
      }

      const nextBtn = userPage.locator("button", { hasText: /^Next$/i }).first();
      if (await nextBtn.isVisible().catch(() => false)) {
        if (await nextBtn.isDisabled()) {
          // Select first option card on the current step (or add title on step 1)
          const titleInput = userPage.locator('main input[type="text"]').first();
          if (await titleInput.isVisible().catch(() => false)) {
            await titleInput.fill("Software Engineer");
            await titleInput.press("Enter");
          } else {
            const optionBtn = userPage
              .locator("main button")
              .filter({ hasNotText: /^Next$/i })
              .first();
            await optionBtn.click();
          }
        }
        await nextBtn.click();
        await userPage.waitForTimeout(200);
      } else {
        await userPage.waitForTimeout(300);
      }
    }
    assert.ok(reachedPaywall, "State (b): onboarding flow must reach Step 13 paywall");

    await userPage.waitForTimeout(500);
    const subAfterOnboarding = await userPage.evaluate(async (email) => {
      const res = await fetch(`/api/user/subscription?email=${encodeURIComponent(email)}`);
      return res.json();
    }, testEmail);
    assert.equal(subAfterOnboarding.onboardingCompleted, true, "State (b): onboardingCompleted must persist as true");
    assert.equal(subAfterOnboarding.active, false, "State (b): unpaid user must remain active: false");
    assert.ok(
      Array.isArray(subAfterOnboarding.selectedCategories),
      `State (b): selectedCategories must be an array (got ${JSON.stringify(subAfterOnboarding.selectedCategories)})`
    );
    assert.ok(
      subAfterOnboarding.selectedCategories.includes("dev") &&
        subAfterOnboarding.selectedCategories.includes("marketing"),
      `State (b): selectedCategories must include dev & marketing (got ${JSON.stringify(subAfterOnboarding.selectedCategories)})`
    );
    console.log("[E2E] State (b) passed.");

    // =========================================================================
    // STATE (c): Signed-In, Onboarded, No Active Paid Plan
    // =========================================================================
    console.log("[E2E] Verifying State (c): Signed-In, Onboarded, Unpaid...");
    // Verify /jobs/[slug]/[jobSlug] remains blurred for unpaid signed-in user
    await userPage.goto(`${baseUrl}${sampleJobHref}`, { waitUntil: "networkidle" });
    const unpaidDetailBlurs = await countVisibleBlurredElements(userPage);
    assert.ok(unpaidDetailBlurs >= 1, "State (c): /jobs/[slug]/[jobSlug] must remain blurred for unpaid signed-in user");
    await assertUpgradeCtaVisible(userPage, "State (c) /jobs/[slug]/[jobSlug]");

    // Verify / remains blurred and save a job from JobDetailDrawer for tracker verification
    await userPage.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    const unpaidHomeBlurs = await countVisibleBlurredElements(userPage);
    assert.ok(unpaidHomeBlurs >= 2, "State (c): / must remain blurred for unpaid signed-in user");

    const boardJobLink = userPage.locator(`#jobs-board a[href="${sampleJobHref}"]`).first();
    const targetJobLink = (await boardJobLink.count()) > 0 ? boardJobLink : userPage.locator('#jobs-board a[href^="/jobs/"]').first();
    await targetJobLink.waitFor({ state: "visible", timeout: 15000 });
    const targetHref = (await targetJobLink.getAttribute("href")) || "";
    savedJobId = targetHref.split("/")[2] || sampleJobId;
    await userPage.waitForFunction(
      () => {
        const el = document.querySelector('#jobs-board a[href^="/jobs/"]');
        return Boolean(el && Object.keys(el).some((k) => k.startsWith("__reactProps")));
      },
      undefined,
      { timeout: 15000 }
    );
    await targetJobLink.click();

    const saveBtn = userPage.locator('button[aria-label="Save job"]').first();
    await saveBtn.waitFor({ state: "visible", timeout: 10000 });
    await saveBtn.click();
    await userPage.waitForTimeout(300);

    await userPage.goto(`${baseUrl}/dashboard`, { waitUntil: "networkidle" });
    assert.ok(
      userPage.url().includes("/dashboard"),
      `State (c): onboarded user must stay on /dashboard (got ${userPage.url()})`
    );
    const dashBodyText = await userPage.locator("body").innerText();
    assert.ok(dashBodyText.includes(testEmail), "State (c): /dashboard must display account email");
    await assertUpgradeCtaVisible(userPage, "State (c) /dashboard");

    // Check Preferences / Settings tab and update categories unconditionally
    const settingsTab = userPage.locator("button", { hasText: /Settings & Preferences/i }).first();
    await settingsTab.waitFor({ state: "visible", timeout: 10000 });
    await settingsTab.click();

    const designBtn = userPage.locator('button[data-category-id="design"]').first();
    await designBtn.waitFor({ state: "visible", timeout: 10000 });
    await designBtn.click();

    const savePrefsBtn = userPage.locator("button", { hasText: /Save Preferences/i }).first();
    await savePrefsBtn.waitFor({ state: "visible", timeout: 10000 });
    const prefsSavePromise = userPage.waitForResponse(
      (res) => res.url().includes("/api/user/digest-preferences") && res.request().method() === "POST",
      { timeout: 10000 }
    );
    await savePrefsBtn.click();
    const prefsSaveRes = await prefsSavePromise;
    assert.equal(prefsSaveRes.status(), 200, "State (c): saving dashboard category preferences must return 200");

    // Switch back to Tracker tab and verify saved job company remains blurred while unpaid
    const trackerTab = userPage.locator("button", { hasText: /Saved & Applications/i }).first();
    await trackerTab.waitFor({ state: "visible", timeout: 10000 });
    await trackerTab.click();
    await userPage.waitForTimeout(300);
    const trackerBlurCount = await countVisibleBlurredElements(userPage);
    assert.ok(trackerBlurCount >= 1, "State (c): /dashboard tracker must blur company names when unpaid");
    console.log("[E2E] State (c) passed.");

    // =========================================================================
    // STATE (d): Signed-In, Onboarded, Active Paid Plan
    // =========================================================================
    console.log("[E2E] Verifying State (d): Signed-In, Onboarded, Active Paid Plan...");
    const checkoutResult = await userPage.evaluate(async (email) => {
      const res = await fetch("/api/checkout/candidate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, planId: "monthly", demoCheckout: true }),
      });
      const json = await res.json().catch(() => ({}));
      return { status: res.status, json };
    }, testEmail);

    assert.equal(
      checkoutResult.status,
      200,
      `State (d): demoCheckout must succeed in non-production (got ${checkoutResult.status}: ${JSON.stringify(checkoutResult.json)})`
    );
    assert.equal(checkoutResult.json.success, true);

    // Fetch real unmasked company name and verify latest-first ordering from API
    const apiCheck = await userPage.evaluate(async ({ jobId, trackedId }) => {
      const [detailRes, trackedRes, listRes] = await Promise.all([
        fetch(`/api/jobs?id=${encodeURIComponent(jobId)}`),
        fetch(`/api/jobs?id=${encodeURIComponent(trackedId)}`),
        fetch("/api/jobs?limit=10"),
      ]);
      const detail = await detailRes.json();
      const tracked = await trackedRes.json();
      const list = await listRes.json();
      return {
        detailJob: detail.jobs?.[0] || null,
        trackedJob: tracked.jobs?.[0] || null,
        listJobs: list.jobs || [],
      };
    }, { jobId: sampleJobId, trackedId: savedJobId || sampleJobId });

    assert.ok(apiCheck.detailJob && apiCheck.detailJob.company, "State (d): unlocked /api/jobs?id=... must return company");
    const realCompany = apiCheck.detailJob.company;
    assert.ok(!/hidden company|••••/i.test(realCompany), `State (d): unlocked company must not be masked (got "${realCompany}")`);
    const trackedCompany = apiCheck.trackedJob?.company || realCompany;
    assert.ok(!/hidden company|••••/i.test(trackedCompany), `State (d): tracked job company must not be masked (got "${trackedCompany}")`);

    // Verify latest-first daily ordering on unlocked API list
    const topJobs = apiCheck.listJobs.slice(0, 5);
    assert.ok(topJobs.length >= 2, "State (d): /api/jobs must return multiple jobs to verify sorting");
    const topCompany = topJobs[0].company;
    assert.ok(!/hidden company|••••/i.test(topCompany), "State (d): /api/jobs list must return unmasked companies for active pass");

    const nowMs = Date.now();
    const todayCutoff = nowMs - 24 * 3600 * 1000;
    const firstPostedMs = Date.parse(topJobs[0].postedAt);
    assert.ok(Number.isFinite(firstPostedMs), "Top job must have valid postedAt timestamp");
    // Ensure non-today jobs don't appear ahead of today's jobs
    let seenNonToday = false;
    for (const j of topJobs) {
      const t = Date.parse(j.postedAt);
      if (!Number.isFinite(t)) continue;
      const isToday = t >= todayCutoff && t <= nowMs + 24 * 3600 * 1000;
      if (!isToday) seenNonToday = true;
      if (isToday && seenNonToday) {
        assert.fail(`Today job ${j.id} (${j.postedAt}) appeared after non-today job in default feed`);
      }
    }

    // Verify / renders unblurred companies
    await userPage.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    await assertCompanyRenderedUnblurred(userPage, topCompany, "State (d) /");

    // Verify /jobs/[slug]/[jobSlug] renders unblurred real company
    await userPage.goto(`${baseUrl}${sampleJobHref}`, { waitUntil: "networkidle" });
    await assertCompanyRenderedUnblurred(userPage, realCompany, "State (d) /jobs/[slug]/[jobSlug]");

    // Verify /dashboard shows active plan controls & unblurred saved tracker
    await userPage.goto(`${baseUrl}/dashboard`, { waitUntil: "networkidle" });
    const paidDashText = await userPage.locator("body").innerText();
    assert.ok(
      /Monthly Pro|Active|Pro Pass|Cancel/i.test(paidDashText),
      "State (d): /dashboard must show active paid plan status & controls"
    );
    await assertCompanyRenderedUnblurred(userPage, trackedCompany, "State (d) /dashboard tracker");

    await userContext.close();
    console.log("[E2E] State (d) passed.");
    console.log("[E2E] All 4 user states verified successfully.");
  } finally {
    // Cleanup test user profile/pass
    try {
      const cleanupCtx = await browser.newContext();
      const cleanupPage = await cleanupCtx.newPage();
      await cleanupPage.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" }).catch(() => {});
      await cleanupPage
        .evaluate(async (email) => {
          await fetch("/api/user/delete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email }),
          }).catch(() => {});
        }, testEmail)
        .catch(() => {});
      await cleanupCtx.close();
    } catch {}

    await browser.close().catch(() => {});
    if (startedHere) {
      await stopServer(serverProcess);
    }
  }
}

run().catch((err) => {
  console.error("[E2E] Verification failed:", err);
  process.exit(1);
});
