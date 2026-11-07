# Strategic Conversion Remediation & 30-Day Action Plan

**Document ID:** `FIX_PLAN`  
**Branch:** `investigate/conversion`  
**Execution Date:** 2026-11-07  
**Status:** Shipped P0 Fixes Verified / Strategic Decision Gates Formulated  

---

## 1. Shipped Code Fixes (Sprint 0 on `investigate/conversion`)

The following critical defects were identified in Phase 0/Phase 1 and remediated directly in the codebase. All changes have passed automated regression tests (`tests/conversion-remediation.test.mjs`) and compiled cleanly in production build.

| Fix ID | Target Component | Defect Resolved | Implementation Details |
| :---: | :--- | :--- | :--- |
| **FIX-001** | `lib/stripe.ts:125, 214` | **Stripe Revenue Disconnect (BUG-001)** | Configured `client_reference_id: 'ml_' + mlVisitorId + '__' + mlSessionId` on both `createJobPostingCheckoutSession` and `createCandidateSubscriptionCheckoutSession`. Enables Minilytics to tie completed Stripe checkouts directly to visitors. |
| **FIX-002** | `app/thanks/page.tsx:28-48` | **Missing Financial Payload (BUG-001)** | Enriched `/thanks` route to parse checkout session params and emit `purchase_completed` with `{ amount, currency, plan }` payload matching `CANDIDATE_PRICING` or `JOB_POSTING_PRICING`. |
| **FIX-003** | `components/onboarding/multi-step-onboarding.tsx:440-520` | **In-App WebView Crash (BUG-002)** | Eliminated blocking browser `window.prompt()` and deleted the silent `candidate@example.com` fallback. Implemented an inline, non-blocking email modal for unauthenticated candidates prior to Stripe redirect. |
| **FIX-004** | `components/onboarding/multi-step-onboarding.tsx:470`, `components/onboarding/onboarding-flow.tsx:344` | **Missing Checkout Tracking (BUG-003)** | Added `data-ml-goal="checkout_click"` and `data-ml-goal-plan` attributes to onboarding checkout submit buttons, capturing previously dark checkout intent. |
| **FIX-005** | `components/pricing/pro-pricing-cards.tsx:221` | **Mislabeled Goal (BUG-004)** | Replaced mislabeled `data-ml-goal="pricing_cta"` on checkout redirect buttons with `data-ml-goal="checkout_click"`. |

---

## 2. Strategic Human Decision Gates

While code bugs have been resolved, conversion will remain constrained unless key strategic business decisions are approved.

```mermaid
flowchart TD
    A["Traffic Ingestion (63% Africa, 50% FB WebView)"] --> B{"Decision 1: Payment Rails"}
    B -->|"Stripe Only"| C["90%+ Card Decline in NG/ZW/KE"]
    B -->|"Add Paystack / Ozow"| D["Local Currency & Mobile Money Accepted"]
    
    D --> E{"Decision 2: Pricing Strategy"}
    E -->|"Flat USD ($6.99/wk = $28/mo)"| F["Unpayable: 40% of Monthly Median Wage"]
    E -->|"Geo-IP PPP Tiers"| G["Affordable: ₦4,500/mo NG / R129/mo ZA"]
    
    G --> H{"Decision 3: Monetization Model"}
    H -->|"Hard Paywall"| I["High Bounce on Low Trust"]
    H -->|"Freemium + Instant Value"| J["High Activation & Organic Referral"]
```

### Decision 1: Payment Gateway Strategy
- **Option A (Stripe Only):** Maintain current Stripe-only infrastructure.
  - *Consequence:* 85%–98% of incoming African visitors will continue to fail checkout due to local banking and currency regulations. Conversion cannot exceed ~0.5%.
- **Option B (Dual-Gateway Hybrid - RECOMMENDED):** Keep Stripe for US/UK/Canada/EU visitors; integrate **Paystack** (for Nigeria NGN cards/bank transfer & Kenya M-Pesa) and **Payfast/Ozow** (for South Africa ZAR & Capitec Pay).
  - *Engineering Effort:* ~2–3 days.
  - *Impact:* Instantly unlocks 63% of current visitor volume.

### Decision 2: Regional Pricing & Purchasing Power Parity (PPP)
- **Option A (Flat Global USD):** Maintain $6.99/week, $17.99/month, $49.99 lifetime across all countries.
  - *Consequence:* Current price represents 28%–43% of median monthly income in Nigeria. Virtually zero organic buyers.
- **Option B (Geo-Targeted PPP Pricing - RECOMMENDED):** Detect visitor country via Cloudflare/Vercel geo headers (`x-vercel-ip-country`) and present local purchasing power pricing:
  - **Nigeria (NG):** ₦4,500/month (~$3.00 USD)
  - **South Africa (ZA):** R129/month (~$7.00 USD)
  - **Kenya (KE):** KES 500/month (~$3.80 USD)
  - **Tier 1 (US/UK/CA/EU):** $17.99/month / $6.99/week.

### Decision 3: Candidate Activation & Paywall Placement
- **Option A (Hard Gated Onboarding):** Demand email and payment upfront before displaying jobs.
  - *Consequence:* Current 86% dismissal rate will persist.
- **Option B (Freemium Value Bridge - RECOMMENDED):**
  - Allow free candidates to view all jobs and apply to standard jobs.
  - Gate high-value features behind Pro: **Direct HR Hiring Manager contact emails**, **Instant WhatsApp/Telegram alerts within 5 minutes of posting**, and **1-Click AI Resume Customizer**.
  - Delay the onboarding prompt until the user has performed a search or viewed 2 jobs.

### Decision 4: Traffic Acquisition Channel Alignment
- **Option A (Current Organic Social):** Continue Facebook/TikTok organic video campaigns.
  - *Action Required:* Must implement in-app browser breakout banners (`FBAN/FBAV`) and local payment rails.
- **Option B (Targeted Geo Diversification):** Direct 30% of social marketing toward US/UK/Canada remote seekers while optimizing African traffic for high-volume free viral distribution.

---

## 3. 30-Day Phased Implementation Plan

```mermaid
gantt
    title 30-Day Conversion Acceleration Roadmap
    dateFormat  YYYY-MM-DD
    section Week 1: Telemetry & In-App UX
    Deploy P0 Fixes & Verify Attribution    :done, 2026-11-08, 2d
    In-App Browser Escape Banner            :active, 2026-11-10, 2d
    Deferred Onboarding (2+ job views)      :2026-11-11, 3d
    section Week 2: Local Rails & PPP
    Paystack Integration (NG/KE)           :2026-11-14, 4d
    Geo-IP Detected Pricing Tiers           :2026-11-17, 3d
    Ozow / Capitec Pay for South Africa     :2026-11-19, 3d
    section Week 3: Trust & Supply
    Company Legal Entity & Trust Badges     :2026-11-21, 2d
    Automated Daily Job Sync Cron           :2026-11-23, 2d
    Curated High-Demand Tech/Support Feeds  :2026-11-25, 3d
    section Week 4: Retargeting & Optimization
    Automated Abandoned Checkout Sequence   :2026-11-28, 3d
    Exit-Intent Pricing Modal               :2026-12-01, 2d
    Conversion Funnel Review & Iteration    :2026-12-04, 3d
```

### Week 1 (Days 1–7): Telemetry Verification & Mobile WebView Optimization
1. **Merge & Deploy P0 Fixes:** Ship `investigate/conversion` branch to staging/production.
2. **Implement WebView Helper:** Add banner for `FBAN/FBAV` traffic: *"Open in Chrome/Safari for Google Login & secure payments"*.
3. **De-escalate Onboarding Friction:** Delay `CandidateOnboardingModal` from 3.5s page load to trigger only after 2 job card clicks or filter interactions.
4. **KPI:** Onboarding dismissal rate drops from 86.1% to $< 50\%$.

### Week 2 (Days 8–14): Local Payment Rails & PPP Pricing
1. **Paystack Integration:** Add Paystack checkout button for Nigeria and Kenya traffic (cards, USSD, bank transfer, M-Pesa).
2. **Geo-IP Pricing Engine:** Implement middleware-driven currency localization (NGN, ZAR, KES, USD).
3. **KPI:** Zero card decline errors on African checkout clicks.

### Week 3 (Days 15–21): Marketplace Supply & Trust Signals
1. **Restore Fresh Supply:** Fix automated daily ingestion cron; prune non-remote clinical listings.
2. **Trust & Entity Hardening:** Add physical address, registered company name, and Stripe Verified Partner badge in footer and checkout modals.
3. **KPI:** Freshness timestamp $< 24$ hours; visitor-to-pricing view rate $> 8\%$.

### Week 4 (Days 22–30): Automated Retention & Abandonment Recovery
1. **Deploy Abandoned Checkout Emails:** Connect captured leads in `candidate-leads.json` to 3-part diagnostic email sequence (0 min, 24 hr, 72 hr) via Resend.
2. **Exit-Intent Poll:** Add single-question survey on pricing modal dismissal.
3. **Review Target:** Overall visitor-to-paid conversion $> 2.5\%$ across all traffic.
