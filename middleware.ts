import { NextResponse } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
const isClerkConfigured =
  publishableKey &&
  !publishableKey.includes("placeholder") &&
  (publishableKey.startsWith("pk_test_") || publishableKey.startsWith("pk_live_"));

// Public-First strategy: Only protect routes that strictly require authentication.
// Dashboard is accessible to email-onboarded and Stripe-subscribed users without forcing a Clerk /sign-in redirect.
const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
]);

const middleware = isClerkConfigured
  ? clerkMiddleware(async (auth, req) => {
      // Intentionally skip auth.protect() on /dashboard so email-onboarded
      // and Stripe-subscribed candidates can view their dashboard without being redirected to /sign-in.

      const { userId, sessionClaims } = await auth();
      if (isProtectedRoute(req) && !userId) {
        // Unauthenticated visitors may view the /dashboard preview without being forced to /sign-in
        return NextResponse.next();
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
  : function defaultMiddleware() {
      return NextResponse.next();
    };

export default middleware;

export const config = {
  matcher: [
    "/dashboard(.*)",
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
