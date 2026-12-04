import { NextResponse } from "next/server";
import { getActiveCandidatePass, getPassExpirationInfo } from "@/lib/candidate-passes-repository";
import { getSubscriber } from "@/lib/subscribers-repository";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const email = searchParams.get("email");

  if (!email) {
    return NextResponse.json({ active: false, error: "Email query parameter is required" }, { status: 400 });
  }

  const normalizedEmail = email.toLowerCase().trim();

  try {
    const pass = await getActiveCandidatePass(normalizedEmail);
    const subscriber = getSubscriber(normalizedEmail);
    const expInfo = pass ? getPassExpirationInfo(pass) : null;
    const hasActivePass = Boolean(pass && pass.status === "active" && !expInfo?.isExpired);
    const onboardingCompleted = Boolean(hasActivePass || subscriber);

    let sanitizedPass = null;
    if (hasActivePass && pass) {
      const {
        stripe_session_id: _stripeSessionId,
        stripe_payment_intent: _stripePaymentIntent,
        ...safePass
      } = pass;
      void _stripeSessionId;
      void _stripePaymentIntent;
      sanitizedPass = safePass;
    }

    return NextResponse.json({
      active: hasActivePass,
      pass: sanitizedPass,
      expiresAt: hasActivePass ? expInfo?.expiresAt ?? null : null,
      daysRemaining: hasActivePass ? expInfo?.daysRemaining ?? null : null,
      onboardingCompleted,
    });
  } catch (error) {
    console.error("Error checking subscription status:", error);
    return NextResponse.json({ active: false, error: "Internal server error" }, { status: 500 });
  }
}
