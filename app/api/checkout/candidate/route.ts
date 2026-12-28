import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createCandidateSubscriptionCheckoutSession, getAppBaseUrl } from "@/lib/stripe";
import { CANDIDATE_PRICING, CandidatePlanId, normalizeCategoryIds } from "@/lib/constants";
import { saveCandidatePass } from "@/lib/candidate-passes-repository";
import { getUserProfileByEmail, saveUserProfile } from "@/lib/user-profiles-repository";
import { notifyPaymentReceived } from "@/lib/telegram";
import { saveCandidateLead, markLeadConverted } from "@/lib/candidate-leads-repository";
import { saveSubscriber } from "@/lib/subscribers-repository";
import { SESSION_COOKIE_NAME, signSessionEmail } from "@/lib/job-sanitizer";

const CandidateCheckoutSchema = z.object({
  email: z.string().email("A valid email is required for early alerts"),
  planId: z.enum(["starter", "weekly", "monthly", "lifetime", "pro_monthly", "pro_quarterly"]).optional().default("monthly"),
  ml_visitor_id: z.string().optional(),
  ml_session_id: z.string().optional(),
  demoCheckout: z.boolean().optional(),
  selectedCategories: z.array(z.string()).optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parseResult = CandidateCheckoutSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parseResult.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { email, planId, demoCheckout, selectedCategories: rawSelectedCategories } = parseResult.data;
  const cleanEmail = email.toLowerCase().trim();
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const isLiveStripe = Boolean(stripeKey && !stripeKey.includes("placeholder"));
  const isDemoCheckout =
    process.env.NODE_ENV !== "production" &&
    (Boolean(demoCheckout) || request.headers.get("x-rwd-demo-checkout") === "1");
  const appUrl = getAppBaseUrl();

  try {
    let jar: Awaited<ReturnType<typeof cookies>> | null = null;
    try {
      jar = await cookies();
    } catch {
      jar = null;
    }
    const mlVisitorId = jar?.get("ml_vid")?.value || parseResult.data.ml_visitor_id || "";
    const mlSessionId = jar?.get("ml_sid")?.value || parseResult.data.ml_session_id || "";

    // 1. Capture candidate lead immediately upon checkout initiation
    await saveCandidateLead({
      email: cleanEmail,
      source: "onboarding_abandoned_checkout",
      selected_plan: planId,
      ml_visitor_id: mlVisitorId,
      ml_session_id: mlSessionId,
    }).catch(() => {});

    // Ensure subscriber record exists for alerts
    await saveSubscriber({
      email: cleanEmail,
      category: "checkout_initiated",
    }).catch(() => {});

    if (isLiveStripe && !isDemoCheckout) {
      const session = await createCandidateSubscriptionCheckoutSession({
        email: cleanEmail,
        planId: planId as CandidatePlanId,
        successUrl: `${appUrl}/thanks?session_id={CHECKOUT_SESSION_ID}&subscription=success&plan=${planId}`,
        cancelUrl: `${appUrl}/?subscription=cancelled`,
        mlVisitorId,
        mlSessionId,
      });

      return NextResponse.json({ url: session.url });
    }

    // Security Gate: In production, payment provider must be configured.
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { error: "Payment gateway is currently unavailable. Please contact support." },
        { status: 503 }
      );
    }

    // Development / demoCheckout fallback: Record in persistent repository and bind signed session cookies
    const existingProfile = await getUserProfileByEmail(cleanEmail);
    const normalizedCategories = normalizeCategoryIds(
      rawSelectedCategories && rawSelectedCategories.length > 0
        ? rawSelectedCategories
        : existingProfile?.target_roles || []
    );

    const selectedPlan = CANDIDATE_PRICING.plans[planId as CandidatePlanId] || CANDIDATE_PRICING.plans.monthly;
    await saveCandidatePass({
      email: cleanEmail,
      amount: selectedPlan.price,
      currency: "USD",
      status: "active",
      plan: planId,
      ...(normalizedCategories.length > 0
        ? { selected_categories: normalizedCategories, target_roles: normalizedCategories }
        : {}),
    });

    await saveUserProfile({
      clerk_user_id:
        existingProfile?.clerk_user_id ||
        `usr_email_${Buffer.from(cleanEmail).toString("base64url").slice(0, 24)}`,
      email: cleanEmail,
      is_pro: true,
      pro_plan: planId,
      onboarding_completed: true,
      ...(normalizedCategories.length > 0 ? { target_roles: normalizedCategories } : {}),
    });

    await markLeadConverted(cleanEmail).catch(() => {});

    await notifyPaymentReceived({
      paymentType: "candidate_subscription",
      amount: selectedPlan.price,
      currency: "USD",
      customerEmail: cleanEmail,
      planName: selectedPlan.name,
      paymentId: "dev_checkout",
    }).catch((err) => console.warn("[Telegram Alert Error]:", err));

    const response = NextResponse.json({
      success: true,
      mode: "dev_simulated",
      plan: planId,
      selectedCategories: normalizedCategories,
      url: `/?subscription=success&plan=${planId}#jobs-board`,
    });

    response.cookies.set(SESSION_COOKIE_NAME, signSessionEmail(cleanEmail), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 31536000,
    });
    response.cookies.set("rwd_onboarding_completed", "true", {
      path: "/",
      maxAge: 31536000,
      sameSite: "lax",
    });
    response.cookies.set("onboarding_completed", "true", {
      path: "/",
      maxAge: 31536000,
      sameSite: "lax",
    });

    return response;
  } catch (error) {
    console.error("Candidate checkout error:", error);
    return NextResponse.json({ error: "Failed to initiate candidate checkout" }, { status: 500 });
  }
}
