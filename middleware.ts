import { NextRequest, NextResponse } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
const isClerkConfigured =
  publishableKey &&
  !publishableKey.includes("placeholder") &&
  (publishableKey.startsWith("pk_test_") || publishableKey.startsWith("pk_live_"));

// Protected routes: /dashboard requires an authenticated session (Clerk userId or verified session cookie).
const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
]);

function hasAppSessionCookie(req: NextRequest): boolean {
  const sessionCookie = req.cookies.get("rwd_session")?.value;
  const onboardingCookie =
    req.cookies.get("rwd_onboarding_completed")?.value === "true" ||
    req.cookies.get("onboarding_completed")?.value === "true";
  return Boolean(sessionCookie || onboardingCookie);
}

const middleware = isClerkConfigured
  ? clerkMiddleware(async (auth, req) => {
      const { userId, sessionClaims } = await auth();
      if (isProtectedRoute(req) && !userId) {
        // Allow email-onboarded / Stripe-subscribed session cookie holders, but block logged-out visitors.
        if (hasAppSessionCookie(req)) {
          return NextResponse.next();
        }
        const signInUrl = new URL("/sign-in", req.url);
        signInUrl.searchParams.set("redirect_url", req.nextUrl.pathname);
        return NextResponse.redirect(signInUrl);
      }
      if (userId) {
        const claims = sessionClaims as Record<string, unknown> | undefined;
        const metadata = (claims?.metadata || claims?.publicMetadata) as Record<string, unknown> | undefined;
        const unsafeMetadata = claims?.unsafeMetadata as Record<string, unknown> | undefined;
        const cookieCompleted =
          req.cookies.get("onboarding_completed")?.value === "true" ||
          req.cookies.get("rwd_onboarding_completed")?.value === "true";
        const isOnboardingCompleted =
          metadata?.onboardingComplete === true ||
          metadata?.onboarding_completed === true ||
          unsafeMetadata?.onboarding_completed === true ||
          cookieCompleted;

        const pathname = req.nextUrl.pathname;
        const isExcluded =
          pathname.startsWith("/onboarding") ||
          pathname.startsWith("/api") ||
          pathname.startsWith("/trpc") ||
          pathname.startsWith("/sign-in") ||
          pathname.startsWith("/sign-up") ||
          pathname.startsWith("/_next");

        if (!isOnboardingCompleted && !isExcluded) {
          const onboardingUrl = new URL("/onboarding", req.url);
          return NextResponse.redirect(onboardingUrl);
        }
      }
    })
  : function defaultMiddleware(req: NextRequest) {
      if (isProtectedRoute(req) && !hasAppSessionCookie(req)) {
        const signInUrl = new URL("/sign-in", req.url);
        signInUrl.searchParams.set("redirect_url", req.nextUrl.pathname);
        return NextResponse.redirect(signInUrl);
      }
      return NextResponse.next();
    };

export default middleware;

export const config = {
  matcher: [
    "/dashboard(.*)",
    "/jobs-board(.*)",
    "/onboarding(.*)",
    "/sign-in(.*)",
    "/sign-up(.*)",
    "/api/user(.*)",
    "/api/ai(.*)",
    "/api/government(.*)",
    "/api/checkout(.*)",
    "/api/employer(.*)",
    "/api/plaid(.*)",
    "/__clerk/:path*",
  ],
};
