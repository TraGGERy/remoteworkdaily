# Telemetry & Analytics Instrumentation Specification

**Document ID:** `INSTRUMENTATION_SPEC`  
**Target Systems:** Minilytics (`https://minilytics.../js/script.js`), Google Analytics (`gtag.js`), Server-Side Telemetry  
**Branch:** `investigate/conversion`  
**Execution Date:** 2026-11-07  

---

## 1. Event Taxonomy & Funnel Pipeline

```mermaid
flowchart LR
    A["visit_recorded"] --> B["job_viewed / job_searched"]
    B --> C["signup_completed"]
    C --> D["onboarding_completed"]
    D --> E["pricing_viewed"]
    E --> F["checkout_click"]
    F --> G["checkout_session_created"]
    G --> H{"payment_result"}
    H -->|"Success"| I["purchase_completed"]
    H -->|"Decline / Error"| J["payment_failed"]
```

---

## 2. Complete Inventory of Analytics Events

### 2.1 Implemented & Remediated Events

| Event Name | Type / Provider | Trigger File & Line | Trigger Condition & Schema Payload |
| :--- | :--- | :--- | :--- |
| `identify` | Client (`window.minilytics`) | `subscription-context.tsx:111` | Clerk user authentication confirmed.<br>`{ user_id: string, email: string, name: string }` |
| `signup_completed` | Client (`window.minilytics`) | `subscription-context.tsx:286`<br>`newsletter-signup.tsx:38` | User completes registration or newsletter capture with valid email.<br>`{ email_captured: boolean, source: string }` |
| `onboarding_modal_dismissed` | Client (`window.minilytics`) | `subscription-context.tsx:288` | User closes `CandidateOnboardingModal` without submitting.<br>`{ step: number, time_spent_ms: number }` |
| `pricing_cta` | Client DOM `data-ml-goal` | `app/page.tsx:288`<br>`candidate-hunter-pass.tsx:206`<br>`candidate-upgrade-modal.tsx:218` | User clicks an element opening pricing tiers or selecting a tier.<br>`{ location: string, plan: "weekly" | "monthly" | "lifetime" }` |
| `checkout_click` | Client DOM `data-ml-goal` | `candidate-upgrade-modal.tsx:331`<br>`multi-step-onboarding.tsx:470`<br>`onboarding-flow.tsx:344`<br>`pro-pricing-cards.tsx:221`<br>`job-post-form.tsx:1016` | User clicks final submit button to initiate Stripe checkout.<br>`{ plan: string, role: "candidate" | "employer", price: number }` |
| `purchase_completed` | Client (`window.minilytics`) | `app/thanks/page.tsx:30-48` | Successful redirect back from Stripe checkout session.<br>`{ amount: number, currency: string, plan: string, session_id: string }` |
| `post_job_click` | Client DOM `data-ml-goal` | `header.tsx:130, 256` | User clicks employer "Post a Job" navigation link.<br>`{ location: "header" | "mobile_menu" }` |

---

### 2.2 Critical Missing Events to Instrument (Sprint 1)

| Event Name | Firing Mechanism | Target File | Trigger Condition & Payload Schema |
| :--- | :--- | :--- | :--- |
| `job_searched` | Client (`window.minilytics`) | `components/job-board/job-search.tsx` | User executes search query or applies filter.<br>`{ query: string, category: string, location_filter: string, result_count: number }` |
| `job_card_viewed` | Client (`window.minilytics`) | `components/job-board/job-card.tsx` | User expands or clicks a job card detail.<br>`{ job_id: string, company: string, is_direct: boolean, is_locked: boolean }` |
| `apply_clicked` | Client (`window.minilytics`) | `components/job-board/job-detail.tsx` | User clicks outbound application URL.<br>`{ job_id: string, company: string, url: string, is_pro: boolean }` |
| `checkout_session_created` | Server (`fetch` to Minilytics) | `lib/stripe.ts:215` | Stripe API successfully returns `cs_live_...` session.<br>`{ session_id: string, plan: string, amount: number, currency: string, visitor_id: string }` |
| `payment_failed` | Client & Webhook | `app/api/webhooks/stripe/route.ts`<br>`app/checkout/cancel/page.tsx` | Payment declined by card issuer, canceled, or Stripe webhook error.<br>`{ error_code: string, error_message: string, plan: string, country: string }` |
| `in_app_browser_detected` | Client (`window.minilytics`) | `app/layout.tsx` | Page loads inside Facebook, Instagram, Twitter, or TikTok WebView.<br>`{ ua: string, app: "facebook" | "instagram" | "tiktok" | "other" }` |

---

## 3. Daily Conversion Health Dashboard Spec

A single-pane-of-glass dashboard to track funnel drop-offs and financial health.

```
+------------------------------------------------------------------------------------+
|                             REMOTE WORK DAILY CONVERSION HEALTH                     |
+------------------------------------------------------------------------------------+
| Visitors: 1,420    | Signups: 284 (20.0%) | Checkouts Started: 42 | Revenue: $1,140 |
+------------------------------------------------------------------------------------+
| FUNNEL STAGES                                                                      |
| 1. Visit                [ 100.0% ]  1,420 visitors                                 |
| 2. Job Interacted       [  68.2% ]    968 interacted with search/cards             |
| 3. Signup Complete      [  20.0% ]    284 captured emails                          |
| 4. Onboarding Complete  [  11.5% ]    163 completed onboarding questionnaire       |
| 5. Pricing CTA Clicked  [   6.4% ]     91 reached pricing table                    |
| 6. Checkout Initiated   [   2.9% ]     42 clicked checkout button                  |
| 7. Payment Succeeded    [   1.8% ]     26 completed orders ($1,140 total)          |
+------------------------------------------------------------------------------------+
| SEGMENTS HEALTH (PAYMENT COMPLETION RATE)                                          |
| United States / UK / CA:  62.5% completion rate  (15 / 24 checkouts)               |
| Nigeria (Paystack):       41.7% completion rate  ( 5 / 12 checkouts)               |
| South Africa (Ozow):      50.0% completion rate  ( 3 /  6 checkouts)               |
| Africa (Stripe USD):       0.0% completion rate  ( 0 / 18 checkouts) [DECLINED]    |
+------------------------------------------------------------------------------------+
| PLATFORM BREAKDOWN                                                                 |
| Desktop Chrome:  3.2% conversion rate    | Facebook In-App Browser: 0.4% conversion|
| Mobile Safari:   2.8% conversion rate    | Android Chrome:          1.9% conversion|
+------------------------------------------------------------------------------------+
```

---

## 4. Automated Alert Thresholds

Real-time alert triggers routed to Telegram / Slack / Email to catch breaks before revenue is lost.

| Alert Name | Severity | Condition Threshold | Evaluation Window | Recommended Triage Action |
| :--- | :---: | :--- | :--- | :--- |
| `ALERT_CHECKOUT_DECLINE_SPIKE` | **CRITICAL** | Card decline / error rate $> 15\%$ of checkout sessions | 30 minutes | Inspect Stripe decline codes; verify currency presentment or bank 3DS gateway status. |
| `ALERT_ZERO_REVENUE_INGESTION` | **CRITICAL** | Stripe creates 5+ successful checkouts while Minilytics logs $0 | 1 hour | Verify `client_reference_id` forwarding and webhook receiver endpoint uptime. |
| `ALERT_WEBVIEW_AUTH_FAIL` | **HIGH** | Clerk SSO failure rate $> 10\%$ on `FBAN/FBAV` traffic | 2 hours | Check if Google RFC 8252 policy is blocking OAuth; verify in-app breakout banner. |
| `ALERT_ONBOARDING_MASS_DROP` | **MEDIUM** | `onboarding_modal_dismissed` rate $> 75\%$ of shown modals | 24 hours | Defer modal trigger timing; verify job listings display properly underneath. |
| `ALERT_JOB_FRESHNESS_STALE` | **MEDIUM** | Freshest job in `jobs.json` is $> 24\text{ hours}$ old | 12 hours | Check automated scraping cron worker logs and upstream ATS sync state. |
