import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createCandidateSubscriptionCheckoutSession } from "@/lib/stripe";
import { CandidatePlanId } from "@/lib/constants";

export const dynamic = "force-dynamic";

/**
 * 1-Click Win-Back Checkout Redirect
 *
 * GET /checkout/winback?email=...&plan=...&coupon=winback50
 *
 * Directly initializes a Stripe Checkout session with the candidate's email,
 * selected plan, and the 50% OFF win-back coupon applied, redirecting the
 * user straight to Stripe with zero quiz/form friction and full Minilytics attribution.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const email = searchParams.get("email")?.toLowerCase().trim();
  const planId = (searchParams.get("plan") || "monthly") as CandidatePlanId;
  const coupon = searchParams.get("coupon") || "winback50";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://remoteworkdaily.com";

  if (!email || !email.includes("@")) {
    return NextResponse.redirect(`${appUrl}/pricing`);
  }

  try {
    const jar = await cookies();
    const mlVisitorId = jar.get("ml_vid")?.value || "";
    const mlSessionId = jar.get("ml_sid")?.value || "";

    const session = await createCandidateSubscriptionCheckoutSession({
      email,
      planId,
      couponId: coupon,
      successUrl: `${appUrl}/thanks?session_id={CHECKOUT_SESSION_ID}&subscription=success&plan=${planId}&winback=true`,
      cancelUrl: `${appUrl}/pricing?winback=cancelled`,
      mlVisitorId,
      mlSessionId,
    });

    if (session.url) {
      return NextResponse.redirect(session.url);
    }
    return NextResponse.redirect(`${appUrl}/pricing`);
  } catch (err) {
    console.error("[Winback Checkout Redirect Error]:", err);
    return NextResponse.redirect(`${appUrl}/pricing`);
  }
}
