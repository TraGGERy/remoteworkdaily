import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

test("supabase-keepalive route exists with fail-closed auth, jobs query, and Telegram alert", () => {
  const routePath = path.join(root, "app", "api", "cron", "supabase-keepalive", "route.ts");
  assert.ok(fs.existsSync(routePath), "Expected app/api/cron/supabase-keepalive/route.ts to exist");

  const src = fs.readFileSync(routePath, "utf8");
  assert.match(src, /CRON_SECRET/, "Route must authenticate with CRON_SECRET");
  assert.match(src, /from\("jobs"\)/, "Route must query public.jobs so both anon and service_role keys work");
  assert.match(src, /sendTelegramNotification/, "Route must alert admin via Telegram on failure");
  assert.match(src, /status:\s*503/, "Route must return HTTP 503 when Supabase is unavailable");
});

test("vercel.json schedules daily /api/cron/supabase-keepalive cron", () => {
  const vercelConfig = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
  assert.ok(Array.isArray(vercelConfig.crons), "vercel.json must define crons array");

  const keepAliveCron = vercelConfig.crons.find(
    (c) => c.path === "/api/cron/supabase-keepalive"
  );
  assert.ok(keepAliveCron, "vercel.json must schedule /api/cron/supabase-keepalive");
  assert.equal(keepAliveCron.schedule, "0 6 * * *");
});

test("daily-email-crons GitHub Action pings /api/cron/supabase-keepalive daily", () => {
  const workflowPath = path.join(root, ".github", "workflows", "daily-email-crons.yml");
  const yaml = fs.readFileSync(workflowPath, "utf8");
  assert.match(yaml, /\/api\/cron\/supabase-keepalive/, "GitHub Actions workflow must trigger keep-alive endpoint");
});
