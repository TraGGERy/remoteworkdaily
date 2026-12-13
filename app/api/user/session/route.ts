import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getActiveCandidatePass, getPassExpirationInfo } from "@/lib/candidate-passes-repository";
import { getUserProfileByEmail } from "@/lib/user-profiles-repository";
import { getSubscriber } from "@/lib/subscribers-repository";
import { normalizeCategoryIds } from "@/lib/constants";
import { SESSION_COOKIE_NAME, signSessionEmail } from "@/lib/job-sanitizer";

export const dynamic = "force-dynamic";

function isClerkConfiguredServer(): boolean {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  return Boolean(
    publishableKey &&
      !publishableKey.includes("placeholder") &&
      (publishableKey.startsWith("pk_test_") || publishableKey.startsWith("pk_live_"))
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  let body: { email?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const rawEmail = typeof body?.email === "string" ? body.email.toLowerCase().trim() : "";
  if (!rawEmail || !EMAIL_RE.test(rawEmail)) {
    return NextResponse.json({ error: "A valid email address is required" }, { status: 400 });
  }

  // In production when Clerk is active, require a verified Clerk session owning the email
  if (process.env.NODE_ENV === "production" && isClerkConfiguredServer()) {
    try {
      const { userId } = await auth();
      if (!userId) {
        return NextResponse.json(
          { error: "Authentication required in production." },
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
      if (!ownedEmails.has(rawEmail)) {
        return NextResponse.json(
          { error: "Forbidden: email does not match signed-in account." },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json({ error: "Authentication verification failed." }, { status: 401 });
    }
  }

  try {
    const [pass, profile] = await Promise.all([
      getActiveCandidatePass(rawEmail),
      getUserProfileByEmail(rawEmail),
    ]);
    const subscriber = getSubscriber(rawEmail);
    const expInfo = pass ? getPassExpirationInfo(pass) : null;
    const hasActiveSubscription = Boolean(pass && pass.status === "active" && !expInfo?.isExpired);
    const onboardingCompleted = Boolean(
      hasActiveSubscription || profile?.onboarding_completed || subscriber
    );

    const rawCategories =
      pass?.selected_categories && pass.selected_categories.length > 0
        ? pass.selected_categories
        : pass?.target_roles && pass.target_roles.length > 0
        ? pass.target_roles
        : profile?.target_roles || [];
    const selectedCategories = normalizeCategoryIds(rawCategories);

    const response = NextResponse.json({
      success: true,
      email: rawEmail,
      onboardingCompleted,
      hasActiveSubscription,
      selectedCategories,
    });

    response.cookies.set(SESSION_COOKIE_NAME, signSessionEmail(rawEmail), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 31536000,
      secure: process.env.NODE_ENV === "production",
    });

    if (onboardingCompleted) {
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
    }

    return response;
  } catch (err) {
    console.error("[User Session POST Error]:", err);
    return NextResponse.json({ error: "Failed to create session" }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  const clearOpts = { path: "/", maxAge: 0, sameSite: "lax" as const };
  response.cookies.set(SESSION_COOKIE_NAME, "", { ...clearOpts, httpOnly: true });
  response.cookies.set("rwd_user_email", "", clearOpts);
  response.cookies.set("onboarding_completed", "", clearOpts);
  response.cookies.set("rwd_onboarding_completed", "", clearOpts);
  return response;
}
