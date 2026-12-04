import { NextResponse } from "next/server";
import { auth, currentUser, clerkClient } from "@clerk/nextjs/server";
import { expireCandidatePass } from "@/lib/candidate-passes-repository";
import { cancelStripeSubscription } from "@/lib/stripe";

function isClerkConfigured(): boolean {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  return Boolean(
    publishableKey &&
      !publishableKey.includes("placeholder") &&
      (publishableKey.startsWith("pk_test_") || publishableKey.startsWith("pk_live_"))
  );
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email } = body;

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { error: "A valid email address is required to cancel a subscription." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();
    let verifiedClerkUserId: string | null = null;

    // Production auth guard: verify signed-in Clerk user owns the target email
    if (isClerkConfigured() && process.env.NODE_ENV === "production") {
      const { userId } = await auth();
      if (!userId) {
        return NextResponse.json(
          { error: "Authentication required. Please sign in to cancel your subscription." },
          { status: 401 }
        );
      }

      const user = await currentUser();
      const ownedEmails = new Set(
        (user?.emailAddresses || [])
          .map((e) => e.emailAddress?.toLowerCase().trim())
          .filter((e): e is string => Boolean(e))
      );
      if (user?.primaryEmailAddress?.emailAddress) {
        ownedEmails.add(user.primaryEmailAddress.emailAddress.toLowerCase().trim());
      }

      if (!ownedEmails.has(normalizedEmail)) {
        return NextResponse.json(
          { error: "Forbidden: You can only cancel a subscription belonging to your signed-in account." },
          { status: 403 }
        );
      }
      verifiedClerkUserId = userId;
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
