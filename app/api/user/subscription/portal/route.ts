import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import { createCustomerPortalSession, getAppBaseUrl } from "@/lib/stripe";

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
    const { email, returnUrl } = body;

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { error: "A valid email address is required." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Production auth guard: verify signed-in Clerk user owns the target email
    if (isClerkConfigured() && process.env.NODE_ENV === "production") {
      const { userId } = await auth();
      if (!userId) {
        return NextResponse.json(
          { error: "Authentication required. Please sign in to access the billing portal." },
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
          { error: "Forbidden: You can only open the billing portal for your signed-in account." },
          { status: 403 }
        );
      }
    }

    const appUrl = getAppBaseUrl();
    const safeReturnUrl =
      typeof returnUrl === "string" && returnUrl.startsWith(appUrl)
        ? returnUrl
        : `${appUrl}/dashboard`;

    const sessionUrl = await createCustomerPortalSession({
      email: normalizedEmail,
      returnUrl: safeReturnUrl,
    });

    if (!sessionUrl) {
      return NextResponse.json({
        url: null,
        message: "Direct billing portal is currently in standard mode. You can cancel your subscription directly here in 1 click.",
      });
    }

    return NextResponse.json({ url: sessionUrl });
  } catch (err) {
    console.error("[Billing Portal API Error]:", err);
    return NextResponse.json(
      { error: "Could not create billing portal session." },
      { status: 500 }
    );
  }
}
