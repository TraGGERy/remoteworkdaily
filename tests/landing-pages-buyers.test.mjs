import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Landing Page Buyers: /hire-remotely redirects cleanly to candidate /pro plans", () => {
  const hirePath = path.resolve("app/hire-remotely/page.tsx");
  assert.ok(fs.existsSync(hirePath), "app/hire-remotely/page.tsx must exist");
  const content = fs.readFileSync(hirePath, "utf-8");

  assert.ok(content.includes('redirect("/pro")'), "/hire-remotely must redirect to /pro");
});

test("Landing Page Buyers: Employer form and Stripe checkout contain zero RemoteOK brand errors", () => {
  const formPath = path.resolve("components/post-job/job-post-form.tsx");
  const formContent = fs.readFileSync(formPath, "utf-8");
  assert.ok(
    !formContent.includes("Why post on RemoteOK?"),
    "job-post-form must NOT mention RemoteOK"
  );
  assert.ok(
    formContent.includes("Why post on Remote Work Daily?"),
    "job-post-form must mention Remote Work Daily"
  );

  const stripePath = path.resolve("lib/stripe.ts");
  const stripeContent = fs.readFileSync(stripePath, "utf-8");
  assert.ok(
    !stripeContent.includes("RemoteOK"),
    "lib/stripe.ts must NOT mention RemoteOK in checkout line items"
  );
  assert.ok(
    stripeContent.includes("Remote Work Daily"),
    "lib/stripe.ts must reference Remote Work Daily"
  );
});

test("Landing Page Buyers: /pro candidate landing page has complete value pillars, pricing, and schemas", () => {
  const proPath = path.resolve("app/pro/page.tsx");
  assert.ok(fs.existsSync(proPath), "app/pro/page.tsx must exist");
  const content = fs.readFileSync(proPath, "utf-8");

  // Sections
  assert.ok(content.includes("CandidateHero"), "must render CandidateHero");
  assert.ok(content.includes("CandidatePainAgitation"), "must render CandidatePainAgitation");
  assert.ok(content.includes("CandidateValuePillars"), "must render CandidateValuePillars");
  assert.ok(content.includes("CandidateComparisonTable"), "must render CandidateComparisonTable");
  assert.ok(content.includes("ProPricingCards"), "must render ProPricingCards");
  assert.ok(content.includes("CandidateTestimonials"), "must render CandidateTestimonials");
  assert.ok(content.includes("CandidateFaq"), "must render CandidateFaq");

  // Canonical and Structured Data
  assert.ok(
    content.includes("https://remoteworkdaily.com/pro"),
    "must have canonical url"
  );
  assert.ok(content.includes('"@type": "FAQPage"'), "must include FAQPage schema");
  assert.ok(content.includes('"@type": "Product"'), "must include Product schema");
  assert.ok(content.includes('"3.99"'), "schema must include weekly tier $3.99");
  assert.ok(content.includes('"9.99"'), "schema must include monthly tier $9.99");
  assert.ok(content.includes('"29.99"'), "schema must include lifetime tier $29.99");
});

test("Landing Page Buyers: Navigation, hero, and sitemap focus 100% on remote job seekers", () => {
  const headerPath = path.resolve("components/navigation/header.tsx");
  const headerContent = fs.readFileSync(headerPath, "utf-8");
  assert.ok(headerContent.includes('href="/pro"'), "Header must link to /pro");
  assert.ok(!headerContent.includes('href="/hire-remotely"'), "Header must not promote employer /hire-remotely");

  const footerPath = path.resolve("components/navigation/footer.tsx");
  const footerContent = fs.readFileSync(footerPath, "utf-8");
  assert.ok(footerContent.includes('href="/pro"'), "Footer must link to /pro");
  assert.ok(!footerContent.includes('href="/hire-remotely"'), "Footer must not promote employer /hire-remotely");

  const sitemapPath = path.resolve("app/sitemap.xml/route.ts");
  const sitemapContent = fs.readFileSync(sitemapPath, "utf-8");
  assert.ok(sitemapContent.includes("${baseUrl}/pro"), "Sitemap must include /pro");
  assert.ok(!sitemapContent.includes("${baseUrl}/hire-remotely"), "Sitemap must exclude /hire-remotely");

  const homePath = path.resolve("app/page.tsx");
  const homeContent = fs.readFileSync(homePath, "utf-8");
  assert.ok(homeContent.includes('href="/pro"'), "Homepage hero must link to /pro");
  assert.ok(!homeContent.includes('href="/hire-remotely"'), "Homepage hero must not promote employer /hire-remotely");
});

test("Landing Page Buyers: Candidate pricing is synchronized across constants and pricing card displays", () => {
  const constantsPath = path.resolve("lib/constants.ts");
  const constantsContent = fs.readFileSync(constantsPath, "utf-8");
  assert.ok(constantsContent.includes("price: 3.99"), "constants must have weekly plan $3.99");
  assert.ok(constantsContent.includes("price: 9.99"), "constants must have monthly plan $9.99");
  assert.ok(constantsContent.includes("price: 29.99"), "constants must have lifetime plan $29.99");

  const cardsPath = path.resolve("components/pricing/pro-pricing-cards.tsx");
  const cardsContent = fs.readFileSync(cardsPath, "utf-8");
  assert.ok(cardsContent.includes("3.99") || cardsContent.includes("CANDIDATE_PRICING.plans.weekly.price"), "cards must display weekly price $3.99");
  assert.ok(cardsContent.includes("9.99"), "cards must display $9.99");
  assert.ok(cardsContent.includes("29.99"), "cards must display $29.99");
});

test("Landing Page Buyers: /hire-remotely supports company logo upload and Plaid ACH payment rail", () => {
  const formPath = path.resolve("components/post-job/job-post-form.tsx");
  const formContent = fs.readFileSync(formPath, "utf-8");

  // Logo file upload
  assert.ok(formContent.includes("handleLogoFileChange"), "must implement file upload handler");
  assert.ok(formContent.includes("readAsDataURL"), "must convert file to base64 Data URL");
  assert.ok(formContent.includes("Upload Logo"), "must provide upload button label");

  // Plaid ACH corporate transfer
  assert.ok(formContent.includes("Corporate ACH Transfer"), "must provide Corporate ACH option");
  assert.ok(formContent.includes("plaid_ach"), "must support plaid_ach payment rail state");
  assert.ok(formContent.includes("handleConnectPlaidBank"), "must implement Plaid connection handler");
  assert.ok(formContent.includes("/api/plaid/create-link-token"), "must call Plaid link token API");

  // Checkout API acceptance
  const checkoutPath = path.resolve("app/api/checkout/route.ts");
  const checkoutContent = fs.readFileSync(checkoutPath, "utf-8");
  assert.ok(checkoutContent.includes("data:image/"), "must allow data:image base64 logo in schema");
  assert.ok(checkoutContent.includes("plaid_ach"), "must support plaid_ach paymentRail in schema and handler");
});
