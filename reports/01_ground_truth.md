# Technical Ground Truth & Payment Infrastructure Audit

**Report ID:** `01_GROUND_TRUTH`  
**Task ID:** `T-001`  
**Branch:** `investigate/conversion`  
**Execution Date:** 2026-11-07  
**Status:** Completed  
**Hypotheses Evaluated:**
- **H1 (Checkout broken / failing):** Partially Confirmed (Checkout API works with live Stripe key; however, critical frontend funnel bugs cause tracking blindspots, in-app mobile failures via `window.prompt`, and missing checkout attributes).
- **H2 (Revenue tracking broken):** Confirmed (Minilytics revenue attribution is completely broken / disconnected; checkout sessions omit `client_reference_id`, webhooks do not sync to Minilytics, and `/thanks` sends zero financial revenue data).

---

## 1. Executive Summary

A comprehensive Phase 0 technical inspection was performed across all checkout endpoints, payment rails, environment variables, frontend user journey triggers, and analytics pipelines.

Key findings:
1. **Live Stripe Credentials in Production / Dev**: The environment holds active Stripe LIVE credentials (`STRIPE_SECRET_KEY` prefixed with `rk_live_`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` with `pk_live_`, and `STRIPE_WEBHOOK_SECRET` with `whsec_`). Checkout session creation successfully creates live Stripe sessions (`cs_live_...`). In contrast, Clerk auth uses test keys (`pk_test_`, `sk_test_`).
2. **Missing Stripe Price IDs**: No fixed `price_...` IDs exist in `.env` or `.env.local`. All pricing is passed dynamically through `price_data` line items ($249 job posts + add-ons, $6.99/wk, $17.99/mo, $49.99 lifetime, $12/mo pro, $29/quarter).
3. **Plaid ACH Rail Configuration**: Plaid credentials (`PLAID_CLIENT_ID`, `PLAID_SECRET`) are missing in active environment files. The codebase defaults to mock sandbox tokens for ACH.
4. **Checkout Click Tracing Disconnect**: `data-ml-goal="checkout_click"` is only attached to 2 buttons in the entire codebase (`CandidateUpgradeModal` and `JobPostForm`). Users who complete onboarding via `MultiStepOnboarding` or `OnboardingFlow` trigger `/api/checkout/candidate` directly **without ever firing `checkout_click`**. Additionally, `ProPricingCards` triggers checkout with `data-ml-goal="pricing_cta"`.
5. **Mobile In-App Browser Blocker**: In `MultiStepOnboarding` (lines 440-443), unauthenticated users trigger a native `window.prompt()`. In mobile WebViews (TikTok, Twitter, Instagram in-app browsers) and Safari standalone mode, `window.prompt` is blocked or cancelled, silently defaulting to `candidate@example.com` and breaking downstream entitlement restoration.
6. **Total Revenue Tracking Breakdown (H2 Confirmed)**: Minilytics relies on `client_reference_id = 'ml_<vid>__<sid>'` on Stripe sessions or Stripe webhooks sent to Minilytics. The app only passes `ml_visitor_id` in Stripe `metadata` (not `client_reference_id`). Stripe webhooks are handled internally by Remote Work Daily without forwarding to Minilytics. The `/thanks` page only fires an unparameterized `window.minilytics("goal", "purchase_completed")` with no monetary value. Minilytics therefore logs **$0 revenue**.

---

## 2. Payment Provider & Rail Ground Truth

### 2.1 Provider Architecture
- **Primary Rail:** Stripe (`stripe` npm package v22.6.2, API version `2025-01-27.acacia`).
- **Secondary Rail (Corporate Employer ACH):** Plaid (`plaid` npm package v47.0.0).
- **Other Providers:** No LemonSqueezy or Dodo Payments integrations exist in application code (only referenced in Minilytics client-side auto-tagging comments).

### 2.2 Environment Variables Audit
Environment variables were inspected across `.env.example`, `.env`, and `.env.local` (presence and prefixes only, zero raw secrets):

| Environment Variable | `.env.example` | `.env` | `.env.local` | Prefix / Status |
| :--- | :--- | :--- | :--- | :--- |
| `STRIPE_SECRET_KEY` | empty | Present | Present | `rk_live_` (Stripe Live Restricted Key, 107 chars) |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | empty | Present | Present | `pk_live_` (Stripe Live Publishable Key) |
| `STRIPE_WEBHOOK_SECRET` | empty | Present | Present | `whsec_` (Stripe Webhook Secret) |
| Stripe Price IDs (`price_...`) | Not defined | Not defined | Not defined | Not used (Dynamic `price_data` in code) |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `pk_test_` | Present | Present | `pk_test_` (Clerk Test Key) |
| `CLERK_SECRET_KEY` | `sk_test_` | Present | Present | `sk_test_` (Clerk Test Key) |
| `PLAID_CLIENT_ID` | empty | Absent | Absent | Absent (Uses mock fallback in `lib/plaid.ts`) |
| `PLAID_SECRET` | empty | Absent | Absent | Absent (Uses mock fallback in `lib/plaid.ts`) |
| `PLAID_ENV` | `sandbox` | Absent | Absent | Defaults to `sandbox` |
| `NEXT_PUBLIC_APP_URL` | Set | Present | Present | `https://remoteworkdaily.com` |

> [!IMPORTANT]
> Stripe keys are **LIVE** (`rk_live_`, `pk_live_`), while Clerk keys are **TEST** (`pk_test_`, `sk_test_`). Restricted Stripe key was verified by testing `stripe.customers.list` and `stripe.checkout.sessions.create`: both succeed and generate live sessions (`cs_live_...`).

---

## 3. Checkout Endpoints & Session Creation Logic

### 3.1 Employer Job Posting Checkout (`POST /api/checkout`)
- **File:** `app/api/checkout/route.ts` & `lib/stripe.ts`
- **Pricing:**
  - Base job listing: $249 USD (`JOB_POSTING_PRICING.basePrice`).
  - Add-ons: Sticky ($89), Highlight ($49), Newsletter ($99), Social ($69), Verified Badge ($0).
- **Line Items:** Constructed via dynamic `price_data` with currency `"usd"`.
- **Mode:** `"payment"`.
- **Customer Creation:** `customer_email: params.userEmail`. No customer record created in Stripe ahead of time.
- **Success URL:** `${appUrl}/thanks?session_id={CHECKOUT_SESSION_ID}&posted=true&jobId=${jobId}`.
- **Cancel URL:** `${appUrl}/hire-remotely?cancelled=true`.
- **Metadata:** `{ type: "job_post", jobId, jobTitle, companyName, sticky, highlight, ml_visitor_id, ml_session_id }`.
- **Idempotency Key:** `checkout-job-${params.jobId}`.
- **Job Status:** Pre-inserted into repository with status `"pending_payment"`.

### 3.2 Candidate Subscription & Access Checkout (`POST /api/checkout/candidate`)
- **File:** `app/api/checkout/candidate/route.ts` & `lib/stripe.ts`
- **Plans Supported (`CANDIDATE_PRICING` in `lib/constants.ts`):**
  - `weekly`: $6.99 / week (`billingType: "subscription"`, interval: `"week"`)
  - `monthly`: $17.99 / month (`billingType: "subscription"`, interval: `"month"`)
  - `lifetime`: $49.99 one-time (`billingType: "one-time"`, mode: `"payment"`)
  - `pro_monthly`: $12.00 / month (`billingType: "subscription"`, interval: `"month"`)
  - `pro_quarterly`: $29.00 / quarter (`billingType: "subscription"`, interval: `"month"`, interval_count: 3)
- **Customer Creation:** `customer_email: cleanEmail`.
- **Success URL:** `${appUrl}/thanks?session_id={CHECKOUT_SESSION_ID}&subscription=success&plan=${planId}`.
- **Cancel URL:** `${appUrl}/?subscription=cancelled`.
- **Metadata:** `{ type: "candidate_pro" | "candidate_subscription", planId, email, ml_visitor_id, ml_session_id }`.
- **Idempotency Key:** `checkout-candidate-${planId}-${cleanEmail}-${Math.floor(Date.now() / 60000)}`.
- **Lead Capture:** Automatically captures abandoned checkout leads in `candidate-leads-repository` before invoking Stripe.

---

## 4. Frontend Checkout Flow & Click Tracing

### 4.1 Trigger Mapping for `pricing_cta` & `checkout_click`

| Event / Attribute | Trigger Element | File & Line | Action Taken on Trigger |
| :--- | :--- | :--- | :--- |
| `data-ml-goal="pricing_cta"` | Top Hero Pill Button | `app/page.tsx:288` | Scrolls or opens upgrade modal |
| `data-ml-goal="pricing_cta"` | Hunter Pass Banner Button | `candidate-hunter-pass.tsx:206` | Calls `openUpgradeModal()` |
| `data-ml-goal="pricing_cta"` | Candidate Onboarding CTA | `candidate-onboarding-modal.tsx:327` | Advances to pricing step / opens modal |
| `data-ml-goal="pricing_cta"` | Plan Selector (Weekly) | `candidate-upgrade-modal.tsx:218` | Sets `selectedPlan("weekly")` |
| `data-ml-goal="pricing_cta"` | Plan Selector (Monthly) | `candidate-upgrade-modal.tsx:242` | Sets `selectedPlan("monthly")` |
| `data-ml-goal="pricing_cta"` | Plan Selector (Lifetime) | `candidate-upgrade-modal.tsx:266` | Sets `selectedPlan("lifetime")` |
| `data-ml-goal="pricing_cta"` | Gated Apply Locks | `gated-apply-action.tsx:55, 66, 77` | Intercepts click & calls `openUpgradeModal()` |
| `data-ml-goal="pricing_cta"` | Job Table Paywall & Overlay | `job-table.tsx:291, 350` | Opens `CandidateUpgradeModal` |
| `data-ml-goal="pricing_cta"` | Header "Upgrade to Pro" | `header.tsx:117, 243` | Opens `CandidateUpgradeModal` |
| `data-ml-goal="pricing_cta"` | Pro Pricing Cards CTA | `pro-pricing-cards.tsx:221` | Calls `handleCheckout(p.id)` $\rightarrow$ POST `/api/checkout/candidate` $\rightarrow$ Redirects to Stripe |
| `data-ml-goal="checkout_click"` | Upgrade Modal Submit Button | `candidate-upgrade-modal.tsx:331` | Submits form $\rightarrow$ POST `/api/checkout/candidate` $\rightarrow$ Redirects to Stripe |
| `data-ml-goal="checkout_click"` | Employer Post Submit Button | `job-post-form.tsx:1016` | Submits form $\rightarrow$ POST `/api/checkout` $\rightarrow$ Redirects to Stripe |

### 4.2 Checkout Flow Failure Modes & Vulnerabilities
1. **Onboarding Direct Checkout Bypasses `checkout_click`**:
   - `components/onboarding/multi-step-onboarding.tsx` (lines 445-459) and `components/onboarding/onboarding-flow.tsx` (lines 340-354) directly POST to `/api/checkout/candidate` and execute `window.location.assign(url)` / `window.location.href = url`.
   - Neither component contains `data-ml-goal="checkout_click"`.
   - **Impact:** Any user converting from candidate onboarding is completely missing from checkout click analytics.
2. **`window.prompt` Mobile / In-App Browser Exception**:
   - `components/onboarding/multi-step-onboarding.tsx` line 441 executes `window.prompt("Enter your email address...")` if the user is unauthenticated and has no local storage email.
   - On iOS Safari standalone / PWA mode, WKWebView (TikTok, Twitter, LinkedIn in-app browsers), and strict Chrome mobile, `window.prompt` fails silently or is blocked, falling back to `"candidate@example.com"`.
   - **Impact:** Payment receipt is sent to an invalid address, and the user's local profile is not credited upon return.
3. **Mislabeled Goal in `ProPricingCards`**:
   - `components/pricing/pro-pricing-cards.tsx` line 221 labels the direct checkout submit action as `data-ml-goal="pricing_cta"`.

---

## 5. Analytics Instrumentation & Tracking Inventory

### 5.1 Analytics Providers Initialized
1. **Minilytics:** Loaded in `app/layout.tsx` (lines 102-107):
   ```html
   <Script defer data-website-id="2u3p38016p60125j" src="https://minilytics.traggerozzyboune.workers.dev/js/script.js" strategy="afterInteractive" />
   ```
2. **Google Analytics (gtag.js):** Initialized in `app/layout.tsx` (lines 109-123) with Measurement ID `G-9ZNPVPWNT8`. No downstream custom events are ever sent to `gtag`.

### 5.2 Complete Inventory of Analytics Calls

| Event Name | Method / Mechanism | Trigger File & Line | Trigger Condition & Payload |
| :--- | :--- | :--- | :--- |
| `identify` | `window.minilytics("identify", ...)` | `subscription-context.tsx:111` | Clerk signed-in state detected. Payload: `{ user_id, email, name }` |
| `signup_completed` | `window.minilytics("goal", ...)` | `subscription-context.tsx:286` | Onboarding completed with valid email. Payload: None (`{}`) |
| `signup_completed` | `window.minilytics("goal", ...)` | `newsletter-signup.tsx:38` | Newsletter signup successful. Payload: None (`{}`) |
| `signup_completed` | `window.minilytics("goal", ...)` | `catch-emails-banner.tsx:28` | Header email capture submitted. Payload: None (`{}`) |
| `onboarding_modal_dismissed` | `window.minilytics("goal", ...)` | `subscription-context.tsx:288` | Onboarding dismissed without email. Payload: None (`{}`) |
| `purchase_completed` | `window.minilytics("goal", ...)` | `thanks/page.tsx:30` | `/thanks` route mounted with `session_id`. Payload: None (`{}`) |
| `pricing_cta` | DOM `data-ml-goal` click | Multiple (14 instances) | Clicked plan selector, hero pill, or lock badge. Attributes: `location`, `plan` |
| `checkout_click` | DOM `data-ml-goal` click | `candidate-upgrade-modal.tsx:331`, `job-post-form.tsx:1016` | Clicked final checkout submit button. Attribute: `data-ml-goal-plan` |
| `signup_click` | DOM `data-ml-goal` click | `auth-buttons.tsx:13, 27` | Clicked sign up button in header |
| `post_job_click` | DOM `data-ml-goal` click | `header.tsx:130, 256` | Clicked post a job button in header |

### 5.3 Missing Funnel Events
- `checkout_page_viewed` / `checkout_modal_opened`: Not tracked when user opens modal or loads `/hire-remotely`.
- `checkout_started` / `checkout_session_created`: Not tracked when API endpoint creates a Stripe session.
- `payment_failed`: Not tracked when user cancels or payment fails at Stripe. Cancel URLs (`/?subscription=cancelled`, `/hire-remotely?cancelled=true`) contain zero event tracking.
- `payment_succeeded`: Only emits `purchase_completed` on client without amount or currency.

---

## 6. Revenue Tracking & Attribution Breakdown (Hypothesis H2)

### 6.1 Why Minilytics Revenue Attribution Is Broken
Minilytics (`surendrapandar/minilytics`) implements revenue attribution by reconciling Stripe transactions against web visitors using one of two methods:
1. **`client_reference_id` Matching:** Minilytics expects Stripe Payment Links or Checkout Sessions to have `client_reference_id` set to `'ml_' + ml_visitor_id + '__' + ml_session_id`.
   - **Codebase Truth:** In `lib/stripe.ts` (`createJobPostingCheckoutSession` lines 105-124, `createCandidateSubscriptionCheckoutSession` lines 182-211), `client_reference_id` is **never set**. The values are passed solely in `metadata.ml_visitor_id` and `metadata.ml_session_id`.
2. **Stripe Webhook Ingestion by Minilytics:** Minilytics requires Stripe webhooks to hit its own worker endpoint (`https://minilytics.../api/webhooks`) to read payment totals and attribute dollar revenue.
   - **Codebase Truth:** Stripe webhooks are directed exclusively to Remote Work Daily (`https://remoteworkdaily.com/api/webhooks/stripe`). The webhook handler in `app/api/webhooks/stripe/route.ts` **never forwards payment data to Minilytics**.
3. **Client-Side Value Blindspot:** On `/thanks`, `window.minilytics("goal", "purchase_completed")` passes no props (`{}`). Minilytics does not compute revenue from raw goal hits.

**Conclusion:** Hypothesis **H2 is 100% CONFIRMED**. Remote Work Daily revenue cannot be attributed or displayed in Minilytics.

---

## 7. Webhook Handling & Entitlements Sync

### 7.1 Webhook Lifecycle (`app/api/webhooks/stripe/route.ts`)
- **Signature Verification:** Verified via `stripe.webhooks.constructEvent(body, signature, webhookSecret)`. Returns HTTP 400 on signature failure.
- **Events Handled:**
  - `checkout.session.completed`:
    - `candidate_pro`: Calls `setUserProStatus`, updates Clerk user public metadata (`isPro: true, proPlan`), persists pass to local `candidate-passes.json` and Supabase `candidate_passes` table, marks lead converted, sends Resend confirmation email, sends Telegram notification.
    - `job_boost`: Invokes `boostJob(jobId, 30)` (local JSON + Supabase `jobs`), sends Resend confirmation email, sends Telegram notification.
    - `candidate_subscription` / `candidate_pass`: Calls `saveCandidatePass` (local JSON + Supabase `candidate_passes`), sends Resend email, sends Telegram notification.
    - `job_post` (by `jobId`): Sets job status to `"active"`, sets `sticky` and `featured`, updates `jobs.json` and Supabase `jobs`, sends Resend confirmation, sends Telegram notification.
  - `invoice.payment_succeeded`: Renews candidate pass (`saveCandidatePass`), sends Resend renewal email, sends Telegram notification.
  - `customer.subscription.deleted`: Retrieves customer email via Stripe API, calls `expireCandidatePass` (`status: "expired"` in local JSON + Supabase).
  - `checkout.session.expired`: Archives pending job listing (`status: "archived"`).
- **Events NOT Handled:**
  - `customer.subscription.created` (relies on `checkout.session.completed`).
  - `customer.subscription.updated` (plan changes or card updates not synced).
  - `invoice.payment_failed` (user pass remains active until explicitly deleted).

---

## 8. Bug Inventory

| Bug ID | Severity | File & Location | Description & Repro | Recommended Remediation |
| :--- | :--- | :--- | :--- | :--- |
| `BUG-001` | **CRITICAL** | `lib/stripe.ts:125, 214` & `thanks/page.tsx:30` | **Revenue Attribution Disconnect (H2):** Stripe checkout sessions omit `client_reference_id`, and webhook does not notify Minilytics. Revenue shows $0. | Set `client_reference_id: 'ml_' + mlVisitorId + '__' + mlSessionId` on all Stripe sessions; pass `{ amount, currency, plan }` in `/thanks` goal. |
| `BUG-002` | **HIGH** | `components/onboarding/multi-step-onboarding.tsx:441` | **In-App Mobile Browser Prompt Crash:** `window.prompt()` blocks or crashes on mobile in-app browsers, defaulting to `"candidate@example.com"`. | Replace `window.prompt()` with an inline email input dialog step before checkout. |
| `BUG-003` | **HIGH** | `components/onboarding/multi-step-onboarding.tsx:445` & `components/onboarding/onboarding-flow.tsx:340` | **Missing Funnel Tracking on Onboarding Checkout:** Checkout triggered directly without `checkout_click` attribute or tracking call. | Add `data-ml-goal="checkout_click"` and explicit `trackEvent("checkout_started")`. |
| `BUG-004` | **MEDIUM** | `components/pricing/pro-pricing-cards.tsx:221` | **Mislabeled Pricing CTA:** Submit button triggers checkout directly but is tagged with `pricing_cta` instead of `checkout_click`. | Change goal attribute on checkout submission to `checkout_click`. |
| `BUG-005` | **MEDIUM** | `app/api/webhooks/stripe/route.ts` | **Missing Payment Failure Lifecycle:** `invoice.payment_failed` is unhandled, leaving failed subscriptions active. | Add handler for `invoice.payment_failed` to set pass status to `past_due`. |
