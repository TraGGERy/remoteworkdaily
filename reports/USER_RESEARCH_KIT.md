# Qualitative Discovery & User Research Kit

**Document ID:** `USER_RESEARCH_KIT`  
**Purpose:** Extract rapid qualitative evidence from current non-converting visitors and abandoned checkout leads.  
**Investigation Branch:** `investigate/conversion`  
**Execution Date:** 2026-11-07  

---

## 1. Post-Signup 1-Question Micro-Survey

Embedded directly into the onboarding completion card or triggered immediately via welcome email to understand primary intent.

### Implementation
- **Component Placement:** Bottom of onboarding match view (`components/onboarding/onboarding-flow.tsx`) or step 2 of `CandidateOnboardingModal`.
- **Question:** *"What is the single biggest blocker in your remote job search right now?"*
- **Options (Single Select):**
  1. `[ ]` Most jobs require US/EU citizenship or location.
  2. `[ ]` Hundreds of people apply before I even see the job.
  3. `[ ]` I don't have direct contact with real hiring managers.
  4. `[ ]` I need help making my CV match international standards.
  5. `[ ]` Other: `[ ________________________________ ]`
- **Follow-up Trigger:** If option 1 or 2 is selected, show: *"Would you like daily WhatsApp/Telegram alerts for worldwide-eligible roles only?"*

---

## 2. Abandoned Checkout Email Sequence (Diagnostic & Non-Pushy)

Targeted at the 8 real leads captured in `data/candidate-leads.json` (and all future abandoned checkout sessions). The tone is empathetic, diagnostic, and helpful rather than aggressive sales.

### Email 1: 0 Minutes (Immediate Diagnostic)
- **Subject:** Quick question about your Remote Work Daily upgrade
- **From:** Victor at Remote Work Daily `<victor@remoteworkdaily.com>`
- **Body:**
```text
Hi {{first_name|there}},

I noticed you were looking at the {{selected_plan}} plan for Remote Work Daily a few minutes ago, but didn't finish setting it up.

No pressure at all! We're currently making sure our checkout works smoothly for members all around the world. Did you run into a technical issue with your card or payment method?

If your local bank card wasn't accepted, or if you prefer using a local payment method (like bank transfer, Ozow, or mobile money), just reply to this email and let me know. 

I'd be glad to set your account up manually or unlock access for you while we test our local payment rails.

Best regards,
Victor
Founder, Remote Work Daily
```

---

### Email 2: 24 Hours Later (Value & Purchasing Power Check)
- **Subject:** Still searching for {{target_roles|remote}} roles?
- **From:** Victor at Remote Work Daily `<victor@remoteworkdaily.com>`
- **Body:**
```text
Hi {{first_name|there}},

I pulled 5 new remote roles today that match your focus in {{target_roles}}:

1. [Role Title 1] - [Company] (Worldwide Remote)
2. [Role Title 2] - [Company] ($[Salary] / Flexible Hours)
3. [Role Title 3] - [Company] (Direct hiring team application)

You can apply to these right now on the board for free.

I also wanted to ask: was our subscription price too steep for your current search budget? We're setting up regional pricing for members in your area, and I'd love your honest thoughts on what a fair monthly rate would be.

Reply with your thoughts and I'll send you a 1-month Pro Pass on us.

Best,
Victor
```

---

### Email 3: 72 Hours Later (Final Diagnostic & Free Pass Offer)
- **Subject:** Can I help you with your CV or job applications?
- **From:** Victor at Remote Work Daily `<victor@remoteworkdaily.com>`
- **Body:**
```text
Hi {{first_name|there}},

Last check-in from me! 

Our goal at Remote Work Daily is to help talented candidates land genuine international remote jobs without paying outrageous fees.

If you have 3 minutes to tell me what prevented you from upgrading (card declined, currency confusion, price, or just didn't see enough value yet), click here to answer 3 quick questions:

👉 [Take 2-Minute Diagnostic Poll]

As a thank you for your feedback, the poll automatically gives you 6 months of Pro Access (verified direct hiring emails and instant alerts) completely free.

Thanks for helping us build something better.

Warmly,
Victor
```

---

## 3. Five-Question Customer Interview Script

For outreach to the 4 users who clicked checkout multiple times (identified via `candidate-leads.json` such as `lindanyamoto04@gmail.com`, `victorsampson98@gmail.com`, `tolabashiru@gmail.com`).

**Incentive Offered:** 6 Months Free Pro Pass + 1-on-1 CV Review.  
**Channel:** WhatsApp / Google Meet / Email.

### Interview Structure

1. **Context & Discovery:**
   - *"Tell me about your job search over the past month. Where have you been looking, and what kind of remote role are you targeting?"*
2. **First Impressions & Discovery:**
   - *"When you first landed on Remote Work Daily, what made you decide to click through and look at the Pro plans?"*
3. **The Checkout Friction Moment (The Core Diagnostic):**
   - *"When you got to the checkout screen, what happened? Did you enter a card that was declined, did you see a currency (USD) that was difficult to pay, or did you decide the price wasn't right for you at that moment?"*
4. **Local Payment Preferences:**
   - *"What payment methods do you normally use when paying for online subscriptions or tools in your country? (e.g. EcoCash, bank transfer, Paystack, local debit card, Flutterwave, PayPal)?"*
5. **Value Expectation:**
   - *"If Remote Work Daily could guarantee you one thing to make you comfortable paying $3 to $5 a month, what would that one feature need to be?"*

---

## 4. Exit-Intent Pricing Poll

Triggers when a desktop cursor moves toward the browser back/close button or when a mobile user clicks the cancel/close icon on `CandidateUpgradeModal`.

### Modal UI Layout
```
+--------------------------------------------------------------+
|                Before you go... help us improve!             |
|                                                              |
|  What's the main reason you didn't upgrade to Pro today?     |
|                                                              |
|  ( ) The price is too high for my current budget             |
|  ( ) My bank card doesn't support international USD          |
|  ( ) I want to see if the free jobs get me interviews first  |
|  ( ) I prefer to pay with mobile money or bank transfer      |
|  ( ) I'm not sure if the jobs are genuine or fresh           |
|                                                              |
|  [ Submit & Continue Browsing Free ]                         |
+--------------------------------------------------------------+
```

### Telemetry Tagging
- Fires Minilytics event `exit_poll_submitted` with `{ reason: string, selected_plan: string }`.
