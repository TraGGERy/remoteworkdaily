import { NextResponse } from "next/server";
import { getActiveCandidatePass, getPassExpirationInfo } from "@/lib/candidate-passes-repository";
import { getSubscriber } from "@/lib/subscribers-repository";
import { getUserProfileByEmail } from "@/lib/user-profiles-repository";
import { normalizeCategoryIds } from "@/lib/constants";
import { resolveVerifiedRequestAuth } from "@/lib/job-sanitizer";
import {
  mapSeniorityToExperienceLevel,
  mapWorkArrangementToWorkplaceType,
  normalizePreferredLocation,
} from "@/lib/user-preferences";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const email = searchParams.get("email");
  const requestedEmail = email ? email.toLowerCase().trim() : "";
  let normalizedEmail = requestedEmail;

  if (process.env.NODE_ENV === "production") {
    const { verifiedClerkEmail, ownedClerkEmails, verifiedSessionEmail } =
      await resolveVerifiedRequestAuth(request);

    if (requestedEmail) {
      const ownsEmail =
        ownedClerkEmails.has(requestedEmail) || verifiedSessionEmail === requestedEmail;
      if (!ownsEmail) {
        return NextResponse.json(
          { active: false, error: "Authentication required" },
          { status: 401 }
        );
      }
      normalizedEmail = requestedEmail;
    } else {
      normalizedEmail = verifiedClerkEmail || verifiedSessionEmail || "";
      if (!normalizedEmail) {
        return NextResponse.json(
          { active: false, error: "Authentication required" },
          { status: 401 }
        );
      }
    }
  } else if (!normalizedEmail) {
    return NextResponse.json({ active: false, error: "Email query parameter is required" }, { status: 400 });
  }

  try {
    const [pass, profile] = await Promise.all([
      getActiveCandidatePass(normalizedEmail),
      getUserProfileByEmail(normalizedEmail),
    ]);
    const subscriber = getSubscriber(normalizedEmail);
    const expInfo = pass ? getPassExpirationInfo(pass) : null;
    const hasActivePass = Boolean(pass && pass.status === "active" && !expInfo?.isExpired);
    const onboardingCompleted = Boolean(hasActivePass || profile?.onboarding_completed || subscriber);

    const rawCategories =
      pass?.selected_categories && pass.selected_categories.length > 0
        ? pass.selected_categories
        : pass?.target_roles && pass.target_roles.length > 0
        ? pass.target_roles
        : profile?.target_roles || [];
    const selectedCategories = normalizeCategoryIds(rawCategories);

    const userPreferences = {
      selectedCategories,
      minSalary:
        typeof pass?.min_salary === "number"
          ? pass.min_salary
          : typeof profile?.min_salary === "number"
          ? profile.min_salary
          : 0,
      preferredLocation: normalizePreferredLocation(
        pass?.preferred_location || profile?.preferred_location
      ),
      workplaceType: profile
        ? mapWorkArrangementToWorkplaceType(profile.work_arrangement, profile.work_type)
        : "all",
      experienceLevel: profile ? mapSeniorityToExperienceLevel(profile.seniority) : "all",
    };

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
      selectedCategories,
      userPreferences,
    });
  } catch (error) {
    console.error("Error checking subscription status:", error);
    return NextResponse.json({ active: false, error: "Internal server error" }, { status: 500 });
  }
}
