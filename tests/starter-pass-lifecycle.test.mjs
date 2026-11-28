import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Starter Pass Lifecycle: 7-day expiration logic is enforced in candidate-passes-repository", () => {
  const repoPath = path.resolve("lib/candidate-passes-repository.ts");
  const content = fs.readFileSync(repoPath, "utf-8");

  assert.ok(content.includes("STARTER_PASS_DURATION_MS = 7 * 24 * 60 * 60 * 1000"), "must define 7-day duration");
  assert.ok(content.includes("export function getPassExpirationInfo"), "must export getPassExpirationInfo");
  assert.ok(content.includes("export function getExpiringStarterPasses"), "must export getExpiringStarterPasses");
  assert.ok(content.includes("export async function markStarterUpgradeReminderSent"), "must export markStarterUpgradeReminderSent");
  assert.ok(content.includes("if (expInfo.isExpired)"), "getActiveCandidatePass must enforce expiration");
});

test("Starter Pass Lifecycle: Daily pro-digest cron dispatches Day 5-6 upgrade reminders", () => {
  const cronPath = path.resolve("app/api/cron/pro-digest/route.ts");
  const content = fs.readFileSync(cronPath, "utf-8");

  assert.ok(content.includes("getExpiringStarterPasses"), "cron must query expiring starter passes");
  assert.ok(content.includes("sendStarterPassUpgradeEmail"), "cron must send upgrade reminder email");
  assert.ok(content.includes("markStarterUpgradeReminderSent"), "cron must mark reminder sent to avoid duplicate emails");
});

test("Starter Pass Lifecycle: Resend confirmation & upgrade emails accurately reflect $2.99 / $9.99 / $29.99", () => {
  const resendPath = path.resolve("lib/email/resend.ts");
  const content = fs.readFileSync(resendPath, "utf-8");

  assert.ok(content.includes("7-Day Starter Pass (One-Time)"), "receipt must label starter pass cleanly");
  assert.ok(content.includes("One-time $2.99 payment — Full 7-day Pro access, zero auto-renewal"), "receipt must clearly state zero auto-renewal");
  assert.ok(content.includes("export async function sendStarterPassUpgradeEmail"), "must export Day 5-6 upgrade email sender");
  assert.ok(content.includes("$9.99/month") && content.includes("$29.99 one-time"), "upgrade email must offer $9.99/mo and $29.99 lifetime");
});

test("Starter Pass Lifecycle: Dashboard displays 7-day countdown and 1-click upgrade CTA", () => {
  const dashPath = path.resolve("app/dashboard/page.tsx");
  const content = fs.readFileSync(dashPath, "utf-8");

  assert.ok(content.includes('subscriptionPlan === "starter"'), "dashboard must detect starter pass");
  assert.ok(content.includes("passDaysRemaining"), "dashboard must show remaining days countdown");
  assert.ok(!content.includes("Post a Job ($249 once)"), "dashboard must not show $249 employer CTA");
});
