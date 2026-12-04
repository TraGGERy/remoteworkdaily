import { Resend } from "resend";
import { CANDIDATE_PRICING } from "@/lib/constants";

let resendInstance: Resend | null = null;

export function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || apiKey.includes("placeholder")) {
    return null;
  }
  if (!resendInstance) {
    resendInstance = new Resend(apiKey);
  }
  return resendInstance;
}

export function getFromEmail(): string {
  return process.env.RESEND_FROM_EMAIL || "Remote Work Daily <notifications@remoteworkdaily.com>";
}


/**
 * Sends a candidate payment confirmation & welcome email after purchasing a Pass / Subscription.
 */
export async function sendCandidatePaymentConfirmationEmail(params: {
  email: string;
  planId: string;
  amount: number;
  currency?: string;
  sessionId?: string;
  isRenewal?: boolean;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const resend = getResendClient();
  if (!resend) {
    console.log(`[Resend Email Skipped - No API Key] Candidate receipt for ${params.email}`);
    return { success: false, error: "RESEND_API_KEY not configured" };
  }

  const plan = CANDIDATE_PRICING.plans[params.planId as keyof typeof CANDIDATE_PRICING.plans] || CANDIDATE_PRICING.plans.monthly;
  const isSubscription = plan.billingType === "subscription";
  const isStarter = params.planId === "starter";
  const renewalText = isStarter
    ? "One-time $2.99 payment — Full 7-day Pro access, zero auto-renewal"
    : isSubscription
    ? plan.interval === "week"
      ? "Auto-renews weekly at $6.99 (cancel anytime in your dashboard)"
      : "Auto-renews monthly at $9.99 (cancel anytime in your dashboard)"
    : "One-time payment (Lifetime access forever, zero recurring fees)";

  const subject = params.isRenewal
    ? `Receipt: Remote Work Daily ${plan.name} Renewal ($${params.amount.toFixed(2)})`
    : `🎉 Welcome to Remote Work Daily Pro — Order Confirmation`;

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }
    .card { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
    .header { background: #0f172a; padding: 32px 24px; text-align: center; }
    .logo { color: #ffffff; font-size: 24px; font-weight: 900; letter-spacing: -0.5px; text-decoration: none; }
    .logo span { color: #ff4742; }
    .content { padding: 32px 28px; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 9999px; font-size: 12px; font-weight: 700; text-transform: uppercase; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; margin-bottom: 16px; }
    h1 { font-size: 22px; font-weight: 800; color: #0f172a; margin-top: 0; line-height: 1.3; }
    p { font-size: 14px; line-height: 1.6; color: #475569; margin: 12px 0; }
    .receipt-box { background: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0; padding: 20px; margin: 24px 0; }
    .receipt-row { display: flex; justify-content: space-between; padding: 8px 0; font-size: 14px; border-bottom: 1px dashed #cbd5e1; }
    .receipt-row:last-child { border-bottom: none; font-weight: 800; font-size: 16px; color: #0f172a; padding-top: 12px; }
    .perks-list { padding: 0; list-style: none; margin: 20px 0; }
    .perks-list li { display: flex; align-items: flex-start; gap: 10px; font-size: 14px; margin-bottom: 10px; color: #334155; }
    .perks-list li span { color: #10b981; font-weight: bold; }
    .btn { display: block; text-align: center; background: #ff4742; color: #ffffff !important; font-weight: 700; font-size: 15px; padding: 14px 24px; border-radius: 10px; text-decoration: none; margin: 28px 0 16px; box-shadow: 0 2px 4px rgba(255, 71, 66, 0.25); }
    .footer { background: #f1f5f9; padding: 20px 28px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
    .footer a { color: #64748b; text-decoration: underline; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <a href="https://remoteworkdaily.com" class="logo">RemoteWork<span>Daily</span></a>
    </div>
    <div class="content">
      <span class="badge">✓ Access Unlocked</span>
      <h1>${params.isRenewal ? "Your subscription renewed successfully" : "Welcome! Your Hunter Pass is active."}</h1>
      <p>Thank you for subscribing to <strong>Remote Work Daily Pro</strong>. You now have full, unrestricted access to direct company ATS applications, early-bird alerts, and transparent compensation data.</p>
      
      <div class="receipt-box">
        <div class="receipt-row">
          <span>Plan</span>
          <span><strong>${plan.name}</strong></span>
        </div>
        <div class="receipt-row">
          <span>Billing Type</span>
          <span>${isStarter ? "7-Day Starter Pass (One-Time)" : plan.interval === "week" ? "Weekly" : plan.interval === "month" ? "Monthly" : "Lifetime"}</span>
        </div>
        <div class="receipt-row">
          <span>Account Email</span>
          <span>${params.email}</span>
        </div>
        ${params.sessionId ? `
        <div class="receipt-row">
          <span>Reference</span>
          <span style="font-family: monospace; font-size: 11px;">${params.sessionId.slice(-14)}</span>
        </div>
        ` : ""}
        <div class="receipt-row">
          <span>Total Paid</span>
          <span>$${params.amount.toFixed(2)} ${(params.currency || "USD").toUpperCase()}</span>
        </div>
      </div>

      <p style="font-size: 12px; color: #64748b; margin-top: -12px; margin-bottom: 20px;">
        ℹ️ ${renewalText}
      </p>

      <h3 style="font-size: 16px; font-weight: 700; color: #0f172a; margin-top: 24px; margin-bottom: 12px;">What's included in your pass:</h3>
      <ul class="perks-list">
        <li><span>✓</span> Direct Company ATS Links (bypass aggregator queues on Greenhouse, Lever, Ashby)</li>
        <li><span>✓</span> 3,500+ Verified 100% Remote Listings with Transparent Pay</li>
        <li><span>✓</span> 2-Hour Early-Bird Alerts before roles reach LinkedIn/Indeed</li>
        <li><span>✓</span> Remote Salary Negotiation Playbook & Email Scripts ($97 value)</li>
      </ul>

      <a href="https://remoteworkdaily.com" class="btn">Explore 3,500+ Verified Remote Jobs →</a>

      <p style="font-size: 13px; color: #64748b; margin-top: 24px;">
        <strong>7-Day Money-Back Guarantee:</strong> If you're not completely satisfied for any reason, reply directly to this email or contact <a href="mailto:support@remoteworkdaily.com" style="color: #ff4742;">support@remoteworkdaily.com</a> for an immediate 100% refund.
      </p>
    </div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} Remote Work Daily • High-Impact Remote Jobs with Transparent Pay</p>
      <p><a href="https://remoteworkdaily.com">Browse Jobs</a> • <a href="https://remoteworkdaily.com/privacy">Privacy Policy</a> • <a href="https://remoteworkdaily.com/terms">Terms</a></p>
    </div>
  </div>
</body>
</html>
`;

  try {
    const data = await resend.emails.send({
      from: getFromEmail(),
      to: params.email,
      subject,
      html,
    });
    console.log(`[Resend Email Sent] Candidate receipt to ${params.email}:`, data);
    return { success: true, id: data.data?.id };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`[Resend Email Error] Failed sending candidate receipt to ${params.email}:`, error);
    return { success: false, error: errorMsg };
  }
}

/**
 * Sends an employer payment confirmation & live advertisement notification.
 */
export async function sendEmployerJobConfirmationEmail(params: {
  email: string;
  companyName: string;
  jobTitle: string;
  jobId: string;
  jobSlug: string;
  amountPaid: number;
  currency?: string;
  sticky?: boolean;
  featured?: boolean;
  newsletter?: boolean;
  social?: boolean;
  sessionId?: string;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const resend = getResendClient();
  if (!resend) {
    console.log(`[Resend Email Skipped - No API Key] Employer receipt for ${params.email}`);
    return { success: false, error: "RESEND_API_KEY not configured" };
  }

  const liveJobUrl = `https://remoteworkdaily.com/jobs/${params.jobId}/${params.jobSlug}`;
  const subject = `🚀 Your Job is LIVE on Remote Work Daily — ${params.jobTitle} at ${params.companyName}`;

  const addOnsList: string[] = [];
  if (params.sticky) addOnsList.push("📌 30-Day Pinned Sticky at Top (+$89)");
  if (params.featured) addOnsList.push("✨ Coral Background Highlight (+$49)");
  if (params.newsletter) addOnsList.push("📬 Newsletter Blast to 120k+ Subscribers (+$59)");
  if (params.social) addOnsList.push("📢 Social & Community Broadcast (+$39)");

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }
    .card { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
    .header { background: #0f172a; padding: 32px 24px; text-align: center; }
    .logo { color: #ffffff; font-size: 24px; font-weight: 900; letter-spacing: -0.5px; text-decoration: none; }
    .logo span { color: #ff4742; }
    .content { padding: 32px 28px; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 9999px; font-size: 12px; font-weight: 700; text-transform: uppercase; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; margin-bottom: 16px; }
    h1 { font-size: 22px; font-weight: 800; color: #0f172a; margin-top: 0; line-height: 1.3; }
    p { font-size: 14px; line-height: 1.6; color: #475569; margin: 12px 0; }
    .receipt-box { background: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0; padding: 20px; margin: 24px 0; }
    .receipt-row { display: flex; justify-content: space-between; padding: 8px 0; font-size: 14px; border-bottom: 1px dashed #cbd5e1; }
    .receipt-row:last-child { border-bottom: none; font-weight: 800; font-size: 16px; color: #0f172a; padding-top: 12px; }
    .job-preview { background: #fff5f5; border: 1px solid #fecdd3; border-radius: 12px; padding: 18px; margin: 20px 0; }
    .btn { display: block; text-align: center; background: #ff4742; color: #ffffff !important; font-weight: 700; font-size: 15px; padding: 14px 24px; border-radius: 10px; text-decoration: none; margin: 28px 0 16px; box-shadow: 0 2px 4px rgba(255, 71, 66, 0.25); }
    .footer { background: #f1f5f9; padding: 20px 28px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <a href="https://remoteworkdaily.com" class="logo">RemoteWork<span>Daily</span></a>
    </div>
    <div class="content">
      <span class="badge">🚀 Listing Published</span>
      <h1>Your Job Listing is Now Live!</h1>
      <p>Congratulations! Your job listing has been verified, indexed in Google Jobs Schema, and is now actively being broadcast to top remote tech talent.</p>

      <div class="job-preview">
        <h3 style="margin: 0 0 6px; font-size: 16px; color: #0f172a;">${params.jobTitle}</h3>
        <p style="margin: 0; font-size: 13px; color: #475569;"><strong>${params.companyName}</strong> • Verified Remote Posting</p>
        <p style="margin: 8px 0 0; font-size: 12px; color: #059669; font-weight: bold;">
          Status: Active (Indexed & Distributed)
        </p>
      </div>

      <div class="receipt-box">
        <div class="receipt-row">
          <span>Standard 30-Day Listing</span>
          <span>$199.00</span>
        </div>
        ${addOnsList.map((addon) => `
        <div class="receipt-row" style="color: #64748b;">
          <span>${addon}</span>
          <span>Included</span>
        </div>
        `).join("")}
        <div class="receipt-row">
          <span>Employer Billing Email</span>
          <span>${params.email}</span>
        </div>
        <div class="receipt-row">
          <span>Total Paid</span>
          <span>$${params.amountPaid.toFixed(2)} ${(params.currency || "USD").toUpperCase()}</span>
        </div>
      </div>

      <a href="${liveJobUrl}" class="btn">View Your Live Job Listing →</a>

      <h4 style="font-size: 14px; font-weight: 700; color: #0f172a; margin-top: 24px; margin-bottom: 8px;">What happens next?</h4>
      <p style="font-size: 13px; color: #475569; margin-bottom: 6px;">• Candidates click directly through to your specified application tracking system (ATS) URL with zero intermediary fees.</p>
      <p style="font-size: 13px; color: #475569; margin-bottom: 6px;">• Your listing stays live for 30 consecutive days.</p>
      <p style="font-size: 13px; color: #475569;">• Need to edit or update your listing? Simply reply to this email.</p>
    </div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} Remote Work Daily • Employer Success Team</p>
      <p>Questions? Reach us anytime at <a href="mailto:support@remoteworkdaily.com" style="color: #64748b;">support@remoteworkdaily.com</a></p>
    </div>
  </div>
</body>
</html>
`;

  try {
    const data = await resend.emails.send({
      from: getFromEmail(),
      to: params.email,
      subject,
      html,
    });
    console.log(`[Resend Email Sent] Employer receipt to ${params.email}:`, data);
    return { success: true, id: data.data?.id };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`[Resend Email Error] Failed sending employer receipt to ${params.email}:`, error);
    return { success: false, error: errorMsg };
  }
}

/**
 * Sends a welcome email when a candidate subscribes to daily/weekly remote job alerts.
 */
export async function sendJobAlertWelcomeEmail(params: {
  email: string;
  category?: string;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const resend = getResendClient();
  if (!resend) {
    console.log(`[Resend Email Skipped - No API Key] Newsletter alert for ${params.email}`);
    return { success: false, error: "RESEND_API_KEY not configured" };
  }

  const catName = params.category && params.category !== "all" ? `${params.category.toUpperCase()} ` : "";
  const subject = `🎯 You're Subscribed: Daily ${catName}Remote Job Alerts — Remote Work Daily`;

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }
    .card { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
    .header { background: #0f172a; padding: 32px 24px; text-align: center; }
    .logo { color: #ffffff; font-size: 24px; font-weight: 900; letter-spacing: -0.5px; text-decoration: none; }
    .logo span { color: #ff4742; }
    .content { padding: 32px 28px; }
    h1 { font-size: 22px; font-weight: 800; color: #0f172a; margin-top: 0; line-height: 1.3; }
    p { font-size: 14px; line-height: 1.6; color: #475569; margin: 12px 0; }
    .btn { display: block; text-align: center; background: #ff4742; color: #ffffff !important; font-weight: 700; font-size: 15px; padding: 14px 24px; border-radius: 10px; text-decoration: none; margin: 28px 0 16px; }
    .footer { background: #f1f5f9; padding: 20px 28px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <a href="https://remoteworkdaily.com" class="logo">RemoteWork<span>Daily</span></a>
    </div>
    <div class="content">
      <h1>You're on the list for verified remote alerts! 🚀</h1>
      <p>Welcome to <strong>Remote Work Daily</strong>. You'll receive our morning digest of verified remote positions with transparent salaries and direct company ATS links before they get crowded on LinkedIn or Indeed.</p>
      
      <p>Over <strong>500+ fresh remote positions</strong> were ingested and verified today from top tech companies including GitLab, Zapier, Automattic, Supabase, Linear, and Cursor.</p>

      <a href="https://remoteworkdaily.com" class="btn">View Today's 500+ Fresh Jobs →</a>

      <p style="font-size: 12px; color: #64748b; margin-top: 24px;">
        Tip: To guarantee our daily digest reaches your primary inbox, please reply to this email with "Hi" or move it out of Promotions/Spam.
      </p>
    </div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} Remote Work Daily</p>
      <p>You received this because you subscribed to remote job alerts on <a href="https://remoteworkdaily.com" style="color: #64748b;">remoteworkdaily.com</a>.</p>
    </div>
  </div>
</body>
</html>
`;

  try {
    const data = await resend.emails.send({
      from: getFromEmail(),
      to: params.email,
      subject,
      html,
    });
    console.log(`[Resend Email Sent] Job alert welcome to ${params.email}:`, data);
    return { success: true, id: data.data?.id };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`[Resend Email Error] Failed sending job alert welcome to ${params.email}:`, error);
    return { success: false, error: errorMsg };
  }
}

/**
 * Sends a daily automated remote job digest to newsletter subscribers.
 */
export async function sendDailyDigestEmail(params: {
  email: string;
  jobs: Array<{
    title: string;
    company: string;
    location?: string;
    salary?: string;
    url: string;
    category?: string;
  }>;
  totalFreshJobsCount?: number;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const resend = getResendClient();
  if (!resend) {
    console.log(`[Resend Email Skipped - No API Key] Daily digest for ${params.email}`);
    return { success: false, error: "RESEND_API_KEY not configured" };
  }

  const dateStr = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const totalCount = params.totalFreshJobsCount || 500;
  const subject = `🔥 Today's Top Remote Jobs (${dateStr}) — ${params.jobs[0]?.title || "Fresh Openings"}`;

  const jobRowsHtml = params.jobs.map((job) => `
    <div style="border-bottom: 1px solid #e2e8f0; padding: 16px 0;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <span style="font-size: 11px; font-weight: 800; color: #ff4742; text-transform: uppercase; letter-spacing: 0.5px;">${job.company}</span>
          <h3 style="font-size: 16px; font-weight: 700; color: #0f172a; margin: 4px 0 6px 0;">
            <a href="${job.url}" style="color: #0f172a; text-decoration: none;">${job.title}</a>
          </h3>
          <div style="font-size: 12px; color: #64748b;">
            <span>📍 ${job.location || "Worldwide"}</span>
            ${job.salary ? `<span style="margin-left: 8px; color: #059669; font-weight: 600;">💰 ${job.salary}</span>` : ""}
          </div>
        </div>
      </div>
      <div style="margin-top: 10px;">
        <a href="${job.url}" style="display: inline-block; font-size: 12px; font-weight: 700; background: #f1f5f9; color: #0f172a; padding: 6px 14px; border-radius: 6px; text-decoration: none;">
          Apply Direct &rarr;
        </a>
      </div>
    </div>
  `).join("");

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }
    .card { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
    .header { background: #0f172a; padding: 28px 24px; text-align: center; }
    .logo { color: #ffffff; font-size: 22px; font-weight: 900; letter-spacing: -0.5px; text-decoration: none; }
    .logo span { color: #ff4742; }
    .content { padding: 28px 24px; }
    .btn { display: block; text-align: center; background: #ff4742; color: #ffffff !important; font-weight: 700; font-size: 15px; padding: 14px 24px; border-radius: 10px; text-decoration: none; margin: 28px 0 16px; }
    .footer { background: #f1f5f9; padding: 20px 24px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <a href="https://remoteworkdaily.com" class="logo">RemoteWork<span>Daily</span></a>
    </div>
    <div class="content">
      <h1 style="font-size: 20px; font-weight: 800; color: #0f172a; margin: 0 0 8px;">Morning Remote Digest • ${dateStr}</h1>
      <p style="font-size: 14px; color: #64748b; margin: 0 0 20px;">
        Here are today's top direct-apply positions with verified salaries. ${totalCount}+ additional positions added today.
      </p>

      <div style="border-top: 1px solid #e2e8f0;">
        ${jobRowsHtml}
      </div>

      <a href="https://remoteworkdaily.com" class="btn">
        View All ${totalCount}+ Jobs on Remote Work Daily &rarr;
      </a>
    </div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} Remote Work Daily • Daily Remote Ingestion Engine</p>
      <p>You received this because you are an active subscriber to Remote Work Daily job alerts.</p>
    </div>
  </div>
</body>
</html>
`;

  try {
    const data = await resend.emails.send({
      from: getFromEmail(),
      to: params.email,
      subject,
      html,
    });
    console.log(`[Resend Email Sent] Daily digest to ${params.email}:`, data);
    return { success: true, id: data.data?.id };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`[Resend Email Error] Failed sending daily digest to ${params.email}:`, error);
    return { success: false, error: errorMsg };
  }
}

/**
 * Sends a personalized 3-day curated job digest to an active Pro subscriber
 * based on their selected roles, categories, and compensation preferences.
 */
export async function sendPro3DayDigestEmail(params: {
  email: string;
  roles: string[];
  jobs: Array<{
    id: string;
    title: string;
    company: string;
    location?: string;
    salary?: string;
    url: string;
    category?: string;
    tags?: string[];
    isDirectAts?: boolean;
    isEarlyAccess?: boolean;
  }>;
  totalFreshMatchesCount?: number;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const resend = getResendClient();
  if (!resend) {
    console.log(`[Resend Email Skipped - No API Key] 3-Day Pro digest for ${params.email}`);
    return { success: false, error: "RESEND_API_KEY not configured" };
  }

  const dateStr = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const rolesLabel = params.roles && params.roles.length > 0 ? params.roles.slice(0, 2).join(" & ") : "Verified Remote Openings";
  const subject = `🎯 Your 3-Day Curated Jobs Digest (${rolesLabel}) — Remote Work Daily Pro`;
  const totalCount = params.totalFreshMatchesCount || params.jobs.length;

  const jobCardsHtml = params.jobs.map((job) => `
    <div style="border-bottom: 1px solid #e2e8f0; padding: 18px 0;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
        <span style="font-size: 11px; font-weight: 800; color: #ff4742; text-transform: uppercase; letter-spacing: 0.5px;">
          ${job.company}
        </span>
        ${job.isEarlyAccess ? `<span style="font-size: 10px; font-weight: 800; background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; padding: 2px 8px; border-radius: 9999px;">⚡ &lt;15 APPLICANTS</span>` : ""}
      </div>

      <h3 style="font-size: 16px; font-weight: 800; color: #0f172a; margin: 0 0 8px 0; line-height: 1.3;">
        <a href="${job.url}" style="color: #0f172a; text-decoration: none;">${job.title}</a>
      </h3>

      <div style="font-size: 13px; color: #64748b; margin-bottom: 10px;">
        <span>📍 ${job.location || "100% Worldwide Remote"}</span>
        ${job.salary ? `<span style="margin-left: 10px; color: #059669; font-weight: 700;">💰 ${job.salary}</span>` : ""}
      </div>

      ${Array.isArray(job.tags) && job.tags.length > 0 ? `
      <div style="margin-bottom: 12px;">
        ${job.tags.slice(0, 4).map((t) => `<span style="display: inline-block; font-size: 11px; font-weight: 600; background: #f1f5f9; color: #475569; padding: 2px 8px; border-radius: 6px; margin-right: 4px; margin-bottom: 4px;">#${t}</span>`).join("")}
      </div>` : ""}

      <div>
        <a href="${job.url}" style="display: inline-block; font-size: 12px; font-weight: 800; background: #ff4742; color: #ffffff !important; padding: 8px 16px; border-radius: 8px; text-decoration: none; box-shadow: 0 1px 3px rgba(255, 71, 66, 0.3);">
          Apply Direct via ATS &rarr;
        </a>
      </div>
    </div>
  `).join("");

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }
    .card { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
    .header { background: #0f172a; padding: 28px 24px; text-align: center; }
    .logo { color: #ffffff; font-size: 22px; font-weight: 900; letter-spacing: -0.5px; text-decoration: none; }
    .logo span { color: #ff4742; }
    .pro-badge { display: inline-block; background: #fef3c7; color: #92400e; font-size: 11px; font-weight: 800; padding: 2px 10px; border-radius: 9999px; margin-top: 8px; border: 1px solid #fde68a; }
    .content { padding: 28px 24px; }
    .pill-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 16px; margin: 16px 0 24px; font-size: 13px; color: #334155; }
    .btn { display: block; text-align: center; background: #0f172a; color: #ffffff !important; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 10px; text-decoration: none; margin: 24px 0 16px; }
    .footer { background: #f1f5f9; padding: 20px 24px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
    .footer a { color: #ff4742; text-decoration: none; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <a href="https://remoteworkdaily.com" class="logo">RemoteWork<span>Daily</span></a>
      <div><span class="pro-badge">★ PRO CANDIDATE 3-DAY DIGEST</span></div>
    </div>
    <div class="content">
      <h1 style="font-size: 20px; font-weight: 800; color: #0f172a; margin: 0 0 6px;">Your 3-Day Curated Job Digest</h1>
      <p style="font-size: 13px; color: #64748b; margin: 0 0 16px;">
        Verified remote positions ingested over the last 72 hours with transparent pay and direct company ATS links.
      </p>

      <div class="pill-box">
        <strong>🎯 Your Selected Criteria:</strong><br>
        <span>Roles: ${params.roles && params.roles.length > 0 ? params.roles.join(", ") : "All Pro Categories"}</span> • 
        <span>Cadence: <strong>Once every 3 days</strong></span>
      </div>

      <div style="border-top: 1px solid #e2e8f0;">
        ${jobCardsHtml}
      </div>

      <a href="https://remoteworkdaily.com" class="btn">
        View All ${totalCount}+ Matching Jobs on Remote Work Daily &rarr;
      </a>

      <p style="font-size: 12px; color: #64748b; text-align: center; margin-top: 20px;">
        Want to adjust your selected roles or salary target? <br>
        <a href="https://remoteworkdaily.com/dashboard" style="color: #ff4742; font-weight: 700;">Update your preferences in your dashboard &rarr;</a>
      </p>
    </div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} Remote Work Daily • Pro Candidate Priority Rail</p>
      <p>You received this email because you have an active Remote Work Daily Pro subscription configured for 3-day job alerts.</p>
      <p><a href="https://remoteworkdaily.com/dashboard">Account &amp; Billing</a> • <a href="https://remoteworkdaily.com/privacy">Privacy Policy</a></p>
    </div>
  </div>
</body>
</html>
`;

  try {
    const data = await resend.emails.send({
      from: getFromEmail(),
      to: params.email,
      subject,
      html,
    });
    console.log(`[Resend Email Sent] 3-Day Pro digest to ${params.email}:`, data);
    return { success: true, id: data.data?.id };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`[Resend Email Error] Failed sending 3-Day Pro digest to ${params.email}:`, error);
    return { success: false, error: errorMsg };
  }
}



/**
 * Sends a polite Day 5–6 reminder to $2.99 7-Day Starter Pass holders before their pass expires,
 * inviting them to keep their momentum with Monthly Pro ($9.99/mo) or Lifetime Access ($29.99 once).
 */
export async function sendStarterPassUpgradeEmail(params: {
  email: string;
  daysRemaining: number;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const resend = getResendClient();
  if (!resend) {
    console.log(`[Resend Email Skipped - No API Key] Starter upgrade reminder for ${params.email}`);
    return { success: false, error: "RESEND_API_KEY not configured" };
  }

  const dayText = params.daysRemaining <= 1 ? "tomorrow" : `in ${params.daysRemaining} days`;
  const subject = `⏳ Your 7-Day Pass expires ${dayText} — keep your early-access edge`;
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f8fafc; margin:0; padding:24px; color:#1e293b;">
  <div style="max-width:580px; margin:0 auto; background:#ffffff; border-radius:16px; border:1px solid #e2e8f0; overflow:hidden;">
    <div style="background:#0f172a; padding:26px 24px; text-align:center;">
      <a href="https://remoteworkdaily.com" style="color:#ffffff; font-size:22px; font-weight:900; text-decoration:none;">RemoteWork<span style="color:#ff4742;">Daily</span></a>
    </div>
    <div style="padding:28px;">
      <p style="font-size:12px; font-weight:800; text-transform:uppercase; color:#b45309; background:#fef3c7; display:inline-block; padding:4px 10px; border-radius:999px; margin:0 0 12px;">
        No Auto-Renewal Reminder
      </p>
      <h1 style="font-size:21px; font-weight:800; color:#0f172a; margin:0 0 12px;">
        Your $2.99 7-Day Starter Pass expires ${dayText}
      </h1>
      <p style="font-size:14px; line-height:1.6; color:#475569;">
        Because your Starter Pass never auto-renews, you won't be charged automatically. If you're still actively applying and want to keep 6-hour early access, verified HR contact emails, and unlimited AI CV tailoring, lock in one of our ongoing plans:
      </p>
      <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:16px; margin:18px 0;">
        <p style="margin:0 0 8px; font-size:14px; color:#0f172a;"><strong>Monthly Pro — $9.99/month</strong> (only 33¢/day · cancel anytime in 1 click)</p>
        <p style="margin:0; font-size:14px; color:#0f172a;"><strong>Lifetime Access — $29.99 one-time</strong> (equals 3 months · pay once forever)</p>
      </div>
      <a href="https://remoteworkdaily.com/pro" style="display:block; text-align:center; background:#ff4742; color:#ffffff; font-weight:800; font-size:15px; padding:14px 24px; border-radius:10px; text-decoration:none; margin:20px 0;">
        Keep My Early Access Running →
      </a>
      <p style="font-size:12px; color:#64748b; margin-top:16px;">
        Already landed interviews? Congrats — reply and tell us! Questions? Email <a href="mailto:support@remoteworkdaily.com" style="color:#ff4742;">support@remoteworkdaily.com</a>.
      </p>
    </div>
  </div>
</body>
</html>`;

  try {
    const data = await resend.emails.send({
      from: getFromEmail(),
      to: params.email,
      subject,
      html,
    });
    return { success: true, id: data.data?.id };
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("[Resend Error - Starter Upgrade Reminder]:", msg);
    return { success: false, error: msg };
  }
}
