import { NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { expireCandidatePass } from "@/lib/candidate-passes-repository";
import { cancelStripeSubscription } from "@/lib/stripe";
import { resolveVerifiedRequestAuth } from "@/lib/job-sanitizer";

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const { email } = body;

    if (!email || typeof email !== "string" || !email.trim()) {
      return NextResponse.json(
        { error: "A valid email address is required to cancel a subscription." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();
    let verifiedClerkUserId: string | null = null;

    // Production auth guard: require Clerk session OR matching verified rwd_session cookie
    if (process.env.NODE_ENV === "production") {
      const { clerkUserId, ownedClerkEmails, verifiedSessionEmail } =
        await resolveVerifiedRequestAuth(request);

      const hasClerkSession = Boolean(clerkUserId && ownedClerkEmails.size > 0);
      if (!hasClerkSession && !verifiedSessionEmail) {
        return NextResponse.json(
          { error: "Authentication required. Please sign in to cancel your subscription." },
          { status: 401 }
        );
      }

      if (!ownedClerkEmails.has(normalizedEmail) && verifiedSessionEmail !== normalizedEmail) {
        return NextResponse.json(
          { error: "Forbidden: You can only cancel a subscription belonging to your signed-in account." },
          { status: 403 }
        );
      }
      verifiedClerkUserId = clerkUserId;
    }

    // 1. Expire local pass, Supabase record, and user_profiles.is_pro
    await expireCandidatePass(normalizedEmail);

    // 2. Attempt Stripe subscription cancellation if connected
    await cancelStripeSubscription(normalizedEmail);

    // 3. Revoke Clerk publicMetadata.isPro if authenticated
    if (verifiedClerkUserId) {
      try {
        const client = await clerkClient();
        await client.users.updateUserMetadata(verifiedClerkUserId, {
          publicMetadata: { isPro: false },
        });
      } catch (clerkErr) {
        console.warn("[Subscription Cancel] Clerk metadata update notice:", clerkErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Your subscription has been successfully cancelled. You will not be charged again.",
    });
  } catch (err) {
    console.error("[Subscription Cancel API Error]:", err);
    return NextResponse.json(
      { error: "Failed to process cancellation. Please try again or contact support." },
      { status: 500 }
    );
  }
}
