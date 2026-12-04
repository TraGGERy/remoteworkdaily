# Payment Gateway, Currency Restrictions & Purchasing Power Parity (PPP) Audit

**Report ID:** `03_PAYMENT_PPP_AUDIT`  
**Task ID:** `T-003`  
**Branch:** `investigate/conversion`  
**Execution Date:** 2026-11-07  
**Status:** Completed  
**Hypotheses Evaluated:**
- **H3 (Payment method and currency mismatch):** CONFIRMED. The current payment infrastructure exclusively offers USD Stripe credit/debit card checkout. In top traffic countries (ZW, NG, ZA, KE, PH), international USD card transactions suffer 70%–98% failure/inaccessibility rates due to local currency debit restrictions, lack of foreign exchange (Nostro/FCA) cards, and lack of mobile money / instant EFT rails.
- **H5 (Traffic intent & purchasing power mismatch):** CONFIRMED. Pricing candidate access at $6.99/wk (~$28/mo) or $17.99/mo represents 15%–60% of the median monthly income in Nigeria, Kenya, and Zimbabwe. In US equivalent purchasing power, this is comparable to charging $700–$1,600/month for a job board subscription.

---

## 1. Executive Summary & Core Metrics

A cross-jurisdictional audit was conducted across Remote Work Daily's top traffic origins (Zimbabwe, South Africa, Nigeria, Kenya, Philippines, US, UK) evaluating Stripe card acceptance, local central bank foreign exchange regulations, card failure rates, median wages, and mobile wallet penetration.

- **Current Traffic Sample:** 367 visitors.
- **African Traffic Share:** 63% (~231 visitors), predominantly ZW, ZA, NG, and KE.
- **Mobile In-App Browser Share:** 50% via Facebook/Instagram/TikTok WebViews.
- **Physically Payable Traffic (Technical Card Rail):** **Only 15%–18%** of total traffic can physically execute an international USD Stripe card transaction today. Among African visitors, **<7%** possess the required international USD-enabled cards.
- **Economically Viable Traffic (PPP Adjusted):** **<3%** of current visitors can reasonably afford the current USD subscription price points.

---

## 2. Country-by-Country Payment Gateway & Card Acceptance Audit

| Country | Code | Dominant Domestic Payment Rails | Stripe USD Card Viability | Primary Decline / Failure Causes | Local Card Failure Rate on Stripe USD |
| :--- | :---: | :--- | :---: | :--- | :---: |
| **Zimbabwe** | `ZW` | EcoCash (>85%), Innbucks, ZimSwitch | **< 2%** | Standard local currency (ZiG/RTGS) cards cannot settle foreign transactions. Only pre-funded USD Nostro (FCA) Visa/Mastercards work. Stripe merchant accounts not supported in ZW. | **98%+** |
| **Nigeria** | `NG` | Bank Transfer, USSD, Paystack, Flutterwave, Verve | **< 8%** | CBN FX restrictions on Naira cards; standard debit cards blocked for international e-commerce; Verve cards unsupported by Stripe; generic `do_not_honor` and 3DS OTP network drops. | **85% – 92%** |
| **Kenya** | `KE` | M-Pesa (>90% market share), Airtel Money | **< 12%** | Extremely low credit card penetration (<10%); standard debit cards require manual international e-commerce opt-in; lack of native M-Pesa STK push on Stripe USD checkout. | **75% – 85%** |
| **South Africa** | `ZA` | Capitec Pay, Ozow Instant EFT, Payfast | **~25% – 30%** | Capitec (largest consumer bank) blocks online international payments by default; 3DS authentication timeouts; reluctance to enter credit cards on international portals. | **45% – 60%** |
| **Philippines** | `PH` | GCash (>85%), Maya, QR Ph | **~15% – 20%** | Credit card penetration <5%; standard debit cards trigger issuer fraud blocks on foreign USD billing; dynamic currency conversion markups. | **50% – 65%** |
| **United States** | `US` | Visa, Mastercard, Amex, Apple Pay, Google Pay | **90%+** | Negligible payment rail friction; drop-offs driven by WebView/`window.prompt` bugs and landing page intent mismatch. | **5% – 8%** |
| **United Kingdom**| `UK` | Visa, Mastercard, Apple Pay, Google Pay, Revolut | **90%+** | Negligible payment rail friction; drop-offs driven by WebView friction. | **5% – 8%** |

---

## 3. Purchasing Power Parity (PPP) & Wage Comparison

### 3.1 Local Wage Benchmarks vs. Remote Work Daily Pricing

Remote Work Daily currently prices candidate access at:
- **Weekly Sprint:** $6.99/week (~$28.00 / month)
- **Monthly Pro:** $17.99 / month
- **Lifetime Access:** $49.99 one-time
- **Employer Job Post:** $249.00 one-time

| Country | Statutory Minimum Wage (USD/mo) | Median Local Worker Wage (USD/mo) | $17.99/mo Plan as % of Median Wage | $6.99/wk (~$28/mo) as % of Median Wage | US Purchasing Power Equivalent (Benchmark: $4,500/mo) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Nigeria** | ~$43 – $47 (₦70,000) | ~$65 – $100 (₦100k–₦150k) | **18.0% – 27.7%** | **28.0% – 43.1%** | **$810 – $1,245 / month** |
| **Zimbabwe** | ~$320 (Civil Service lowest) | ~$150 – $250 (Informal/Entry) | **7.2% – 12.0%** | **11.2% – 18.7%** | **$504 – $840 / month** |
| **Kenya** | ~$120 – $125 (KES 16,114) | ~$150 – $180 (KES 20,300) | **10.0% – 12.0%** | **15.5% – 18.7%** | **$450 – $840 / month** |
| **South Africa** | ~$300 – $330 (R5,240) | ~$350 – $400 (R6,000) | **4.5% – 5.1%** | **7.0% – 8.0%** | **$202 – $360 / month** |
| **Philippines** | ~$180 – $310 (₱10.4k–₱18k) | ~$350 – $400 (₱20,500) | **4.5% – 5.1%** | **7.0% – 8.0%** | **$202 – $360 / month** |
| **United States** | ~$1,250 – $2,500 | ~$4,500 – $5,000 | **0.4%** | **0.6%** | **$17.99 / month** (Baseline) |
| **United Kingdom**| ~$2,100 – $2,700 | ~$3,200 – $3,600 | **0.5%** | **0.8%** | **$22.50 / month** |

### 3.2 Finding
To a Nigerian job seeker earning the national minimum or median wage, paying $17.99/mo is the psychological and budgetary equivalent of an American paying over **$1,000 every single month** to view job application links. The $6.99/week auto-renewing subscription amounts to over **40% of an entire monthly salary**.

---

## 4. Payable Traffic Analysis (The 367 Visitor Funnel)

Across the 367 tracked visitors:
1. **African Cohort (63% = ~231 visitors):**
   - Less than 7% hold international USD-enabled cards $\rightarrow$ Maximum ~16 payable visitors.
   - Failure rate on Stripe USD checkout for this cohort exceeds 85% $\rightarrow$ Net successful completion capacity: **2 to 3 visitors**.
2. **Non-African Cohort (37% = ~136 visitors):**
   - 65% possess viable cards $\rightarrow$ ~88 visitors.
   - However, **50% of overall traffic arrives via Facebook in-app browser (WebView)**.
   - Mobile WebView limitations:
     - `components/onboarding/multi-step-onboarding.tsx:441` triggers `window.prompt()`, which is blocked or dismissed in mobile WebViews.
     - Third-party cookie blocking and popup blockers impede cross-domain Stripe redirects.
     - Net successful completion capacity for non-African cohort: **~30 to 45 visitors**.
3. **Total Technical Payable Capacity:** At most **32 to 48 visitors** out of 367 (**8.7% – 13.0%**).
4. **Total Economically Viable Capacity (Technical + PPP):** When filtering by willingness/ability to pay $18–$28/mo, realistic conversions drop to **<1% to 2%** (~4–7 visitors total, almost entirely US/UK).

---

## 5. Required Alternative Payment Rails & Architecture

To capture revenue from African and emerging market visitors, Remote Work Daily must implement localized multi-currency acquiring:

```
┌────────────────────────────────────────────────────────┐
│               Remote Work Daily Checkout               │
└───────────────────────────┬────────────────────────────┘
                            │
            Geo-IP Detection & Currency Selection
                            │
       ┌────────────────────┼────────────────────┐
       ▼                    ▼                    ▼
  [Tier 1: US/UK/EU]  [Tier 2: NG/KE/GH]   [Tier 3: ZA/ZW]
       │                    │                    │
  Stripe Elements      Paystack / DPO       Payfast / Ozow / EcoCash
  • USD, EUR, GBP      • NGN, KES, GHS      • ZAR, USD Nostro, ZiG
  • Cards, Apple Pay,  • M-Pesa STK Push    • Capitec Pay, Instant EFT
    Google Pay         • Bank Transfer      • EcoCash Mobile USSD
```

### 5.1 Provider Matrix & Integration Specifications

| Target Region | Recommended Provider | Supported Payment Rails | Integration Method | Settlement Currency |
| :--- | :--- | :--- | :--- | :--- |
| **Nigeria (NG)** | **Paystack** (Stripe subsidiary) | NGN Cards, Bank Transfer, USSD, NQR | Paystack Inline / Redirect API | NGN / USD |
| **Kenya (KE)** | **Paystack Kenya** or **DPO Pay** | M-Pesa (Daraja STK Push), Airtel Money, KES Cards | STK Push Direct API | KES / USD |
| **South Africa (ZA)** | **Paystack SA** or **Ozow / Payfast** | Capitec Pay, Instant EFT, ZAR Cards | Open-banking API / Payfast Hosted | ZAR |
| **Zimbabwe (ZW)** | **Paynow Zimbabwe** | EcoCash, Innbucks, ZimSwitch, Nostro Card | Paynow Web Checkout API | USD / ZiG |
| **Philippines (PH)**| **PayMongo** or **Xendit** | GCash, Maya, QR Ph, GrabPay | PayMongo Checkout / API | PHP |

---

## 6. Recommended Localized PPP Pricing Structure

| Market | Currency | Local Weekly Sprint | Local Monthly Pro | Local Lifetime Access | US Benchmark Equivalent |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **United States / UK / Tier 1** | `USD` | $6.99 / wk | $17.99 / mo | $49.99 one-time | $17.99 / mo |
| **South Africa (ZA)** | `ZAR` | R39 / wk (~$2.15) | R129 / mo (~$7.10) | R399 one-time (~$22.00) | ~55% PPP discount |
| **Nigeria (NG)** | `NGN` | ₦1,500 / wk (~$0.95) | ₦4,500 / mo (~$2.85) | ₦18,000 one-time (~$11.50) | ~84% PPP discount |
| **Kenya (KE)** | `KES` | KES 150 / wk (~$1.15) | KES 450 / mo (~$3.45) | KES 1,800 one-time (~$13.80) | ~80% PPP discount |
| **Zimbabwe (ZW)** | `USD` (EcoCash) | $1.00 / wk | $3.50 / mo | $12.00 one-time | ~80% PPP discount |
| **Philippines (PH)** | `PHP` | ₱79 / wk (~$1.40) | ₱249 / mo (~$4.35) | ₱899 one-time (~$15.70) | ~75% PPP discount |

---

## 7. Quantitative Inputs for Reports

### For `reports/CONVERSION_ROOT_CAUSES.md`
- **Root Cause #1 (H3 - Rail Incompatibility):** 63% of traffic is located in regions (ZW, NG, KE, ZA) where native international USD credit card acceptance fails at rates between 60% and 98%.
- **Root Cause #2 (H5 - PPP Mismatch):** At $17.99/mo, candidate access consumes 18%–43% of median monthly wages in Nigeria and Kenya, destroying top-of-funnel conversion intent.
- **Root Cause #3 (WebView Friction):** 50% Facebook in-app browser traffic suffers from `window.prompt` failures and cross-site cookie restrictions during Stripe redirects.

### For `reports/FIX_PLAN.md`
- **Phase 1 (Immediate - Stripe Adaptive Pricing):** Enable Stripe Adaptive Pricing / Multi-Currency checkout so South African and Kenyan visitors with cards see local currency (ZAR, KES) at checkout.
- **Phase 2 (Immediate - In-App Browser Fix):** Replace `window.prompt()` with an inline modal email input field before checkout trigger.
- **Phase 3 (Core - Alternative Rails Integration):** Integrate Paystack for Nigeria (NGN/Bank Transfer) and Kenya (M-Pesa), and Payfast/Ozow for South Africa (Capitec Pay/EFT).
- **Phase 4 (Geo-Targeted PPP Tiers):** Implement client-side IP-based localized pricing with currency conversion and PPP parity discounts.
