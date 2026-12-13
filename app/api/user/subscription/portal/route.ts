import { NextResponse } from "next/server";
import { createCustomerPortalSession, getAppBaseUrl } from "@/lib/stripe";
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
    const { email, returnUrl } = body;

    if (!email || typeof email !== "string" || !email.trim()) {
      return NextResponse.json(
        { error: "A valid email address is required." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Production auth guard: require Clerk session OR matching verified rwd_session cookie
    if (process.env.NODE_ENV === "production") {
      const { clerkUserId, ownedClerkEmails, verifiedSessionEmail } =
        await resolveVerifiedRequestAuth(request);

      const hasClerkSession = Boolean(clerkUserId && ownedClerkEmails.size > 0);
      if (!hasClerkSession && !verifiedSessionEmail) {
        return NextResponse.json(
          { error: "Authentication required. Please sign in to access the billing portal." },
          { status: 401 }
        );
      }

      if (!ownedClerkEmails.has(normalizedEmail) && verifiedSessionEmail !== normalizedEmail) {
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
