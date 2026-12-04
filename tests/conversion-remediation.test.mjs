import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Conversion Remediation (BUG-001): Stripe sessions include client_reference_id with visitor and session IDs", () => {
  const stripePath = path.join(process.cwd(), "lib", "stripe.ts");
  assert.ok(fs.existsSync(stripePath), "lib/stripe.ts must exist");
  const content = fs.readFileSync(stripePath, "utf-8");

  const expectedRefId = "`ml_${params.mlVisitorId || ''}__${params.mlSessionId || ''}`";
  assert.ok(
    content.includes("client_reference_id: " + expectedRefId),
    "lib/stripe.ts must pass formatted client_reference_id"
  );

  // Verify it appears in both createJobPostingCheckoutSession and createCandidateSubscriptionCheckoutSession
  const matches = content.match(/client_reference_id:\s*`ml_\${params\.mlVisitorId\s*\|\|\s*''}_+_\${params\.mlSessionId\s*\|\|\s*''}`/g);
  assert.ok(matches && matches.length >= 2, "client_reference_id must be set in both checkout session methods");
});

test("Conversion Remediation (BUG-001): /thanks page sends monetary payload in purchase_completed goal", () => {
  const thanksPath = path.join(process.cwd(), "app", "thanks", "page.tsx");
  assert.ok(fs.existsSync(thanksPath), "app/thanks/page.tsx must exist");
  const content = fs.readFileSync(thanksPath, "utf-8");

  assert.ok(
    content.includes('window.minilytics("goal", "purchase_completed"'),
    "must fire purchase_completed goal"
  );
  assert.ok(
    content.includes("payload.amount = resolvedAmount") &&
    content.includes("payload.currency = resolvedCurrency") &&
    content.includes("payload.plan = resolvedPlan"),
    "purchase_completed must populate amount, currency, and plan"
  );
});

test("Conversion Remediation (BUG-002): MultiStepOnboarding eliminates window.prompt and candidate@example.com", () => {
  const compPath = path.join(process.cwd(), "components", "onboarding", "multi-step-onboarding.tsx");
  assert.ok(fs.existsSync(compPath), "multi-step-onboarding.tsx must exist");
  const content = fs.readFileSync(compPath, "utf-8");

  assert.ok(!content.includes("window.prompt"), "window.prompt must be removed");
  assert.ok(!content.includes("candidate@example.com"), "candidate@example.com fallback must be removed");
  assert.ok(content.includes("showEmailDialog"), "must provide stateful email dialog for mobile in-app browsers");
});

test("Conversion Remediation (BUG-003 & BUG-004): All checkout trigger buttons attach checkout_click and plan", () => {
  // 1. ProPricingCards
  const proCardsPath = path.join(process.cwd(), "components", "pricing", "pro-pricing-cards.tsx");
  const proContent = fs.readFileSync(proCardsPath, "utf-8");
  assert.ok(
    proContent.includes('data-ml-goal="checkout_click"'),
    "ProPricingCards button must have data-ml-goal=checkout_click"
  );
  assert.ok(
    proContent.includes("data-ml-goal-plan={p.id}"),
    "ProPricingCards button must attach data-ml-goal-plan"
  );

  // 2. OnboardingFlow
  const flowPath = path.join(process.cwd(), "components", "onboarding", "onboarding-flow.tsx");
  const flowContent = fs.readFileSync(flowPath, "utf-8");
  assert.ok(
    flowContent.includes('data-ml-goal="checkout_click"'),
    "OnboardingFlow must have data-ml-goal=checkout_click"
  );
  assert.ok(
    flowContent.includes("data-ml-goal-plan={state.selectedPricingPlan}"),
    "OnboardingFlow must attach selectedPricingPlan"
  );

  // 3. MultiStepOnboarding
  const multiPath = path.join(process.cwd(), "components", "onboarding", "multi-step-onboarding.tsx");
  const multiContent = fs.readFileSync(multiPath, "utf-8");
  assert.ok(
    multiContent.includes('data-ml-goal="checkout_click"'),
    "MultiStepOnboarding must have data-ml-goal=checkout_click"
  );
  assert.ok(
    multiContent.includes("data-ml-goal-plan={planItem.id}"),
    "MultiStepOnboarding plan buttons must attach plan"
  );
  assert.ok(
    multiContent.includes("data-ml-goal-plan={selectedPlan}"),
    "MultiStepOnboarding main submit button must attach plan"
  );
});
