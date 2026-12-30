import { NextResponse } from "next/server";
import {
  getActiveCandidatePass,
  updateCandidatePassPreferences,
} from "@/lib/candidate-passes-repository";
import {
  getUserProfileByEmail,
  saveUserProfile,
} from "@/lib/user-profiles-repository";
import {
  isDueFor3DayDigest,
  getNextDigestDate,
  getCuratedJobsForCandidate,
  dispatchPro3DayDigest,
} from "@/lib/digest-service";
import { getAllJobs } from "@/lib/jobs-repository";
import { normalizeCategoryIds } from "@/lib/constants";
import { resolveVerifiedRequestAuth } from "@/lib/job-sanitizer";
import {
  mapExperienceLevelToSeniority,
  mapSeniorityToExperienceLevel,
  mapWorkArrangementToWorkplaceType,
  mapWorkplaceTypeToProfileFields,
  normalizePreferredLocation,
} from "@/lib/user-preferences";

export const dynamic = "force-dynamic";

async function verifyProductionEmailOwnership(
  request: Request,
  normalizedEmail: string
): Promise<boolean> {
  if (process.env.NODE_ENV !== "production") return true;
  const { ownedClerkEmails, verifiedSessionEmail } = await resolveVerifiedRequestAuth(request);
  return ownedClerkEmails.has(normalizedEmail) || verifiedSessionEmail === normalizedEmail;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const email = searchParams.get("email");

  if (!email || typeof email !== "string" || !email.trim()) {
    return NextResponse.json({ error: "Email query parameter is required" }, { status: 400 });
  }

  const normEmail = email.toLowerCase().trim();
  if (!(await verifyProductionEmailOwnership(request, normEmail))) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const pass = await getActiveCandidatePass(normEmail);
  const profile = await getUserProfileByEmail(normEmail);

  const isPro = Boolean((pass && pass.status === "active") || profile?.is_pro);
  const rawTargetRoles = pass?.selected_categories?.length
    ? pass.selected_categories
    : pass?.target_roles?.length
    ? pass.target_roles
    : profile?.target_roles || [];
  const normalizedCategories = normalizeCategoryIds(rawTargetRoles);
  const targetRoles = normalizedCategories.length > 0 ? normalizedCategories : rawTargetRoles;
  const minSalary = pass?.min_salary || profile?.min_salary || 0;
  const preferredLocation = pass?.preferred_location || profile?.preferred_location || "Worldwide";
  const lastDigestSentAt = pass?.last_digest_sent_at || profile?.last_digest_sent_at || null;

  const nextDigestAt = getNextDigestDate(lastDigestSentAt).toISOString();
  const isDueNow = isDueFor3DayDigest(lastDigestSentAt);

  // Compute live match count for their selected criteria
  const allJobs = getAllJobs();
  const matchingJobs = getCuratedJobsForCandidate(
    {
      email: normEmail,
      target_roles: targetRoles,
      selected_categories: normalizedCategories,
      min_salary: minSalary,
      preferred_location: preferredLocation,
      is_pro: isPro,
    },
    allJobs,
    20
  );

  return NextResponse.json({
    success: true,
    email: normEmail,
    isPro,
    selectedCategories: normalizedCategories,
    userPreferences: {
      selectedCategories: normalizedCategories,
      minSalary,
      preferredLocation: normalizePreferredLocation(preferredLocation),
      workplaceType: profile
        ? mapWorkArrangementToWorkplaceType(profile.work_arrangement, profile.work_type)
        : "all",
      experienceLevel: profile ? mapSeniorityToExperienceLevel(profile.seniority) : "all",
    },
    preferences: {
      target_roles: targetRoles,
      selected_categories: normalizedCategories,
      min_salary: minSalary,
      preferred_location: preferredLocation,
      last_digest_sent_at: lastDigestSentAt,
      next_digest_at: nextDigestAt,
      is_due_now: isDueNow,
      interval_days: 3,
      matching_jobs_count: matchingJobs.length,
    },
  });
}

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
    const { email, target_roles, min_salary, preferred_location, action } = body;

    if (typeof email !== "string" || !email.trim()) {
      return NextResponse.json({ error: "A valid email string is required" }, { status: 400 });
    }

    const normEmail = email.toLowerCase().trim();
    if (!(await verifyProductionEmailOwnership(request, normEmail))) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const pass = await getActiveCandidatePass(normEmail);
    const profile = await getUserProfileByEmail(normEmail);

    const isPro = Boolean((pass && pass.status === "active") || profile?.is_pro);

    // If user clicks "Send test digest to my email now"
    if (action === "send_test_digest") {
      if (!isPro) {
        return NextResponse.json(
          { error: "Active Pro subscription required to receive curated 3-day digests" },
          { status: 403 }
        );
      }

      const prefs = {
        email: normEmail,
        target_roles:
          (Array.isArray(target_roles) ? (target_roles as string[]) : undefined) ||
          pass?.target_roles ||
          profile?.target_roles ||
          [],
        min_salary:
          min_salary !== undefined && min_salary !== null && min_salary !== ""
            ? Number(min_salary)
            : pass?.min_salary || profile?.min_salary || 0,
        preferred_location:
          (typeof preferred_location === "string" && preferred_location.trim()
            ? preferred_location.trim()
            : undefined) ||
          pass?.preferred_location ||
          profile?.preferred_location ||
          "Worldwide",
        last_digest_sent_at: pass?.last_digest_sent_at || profile?.last_digest_sent_at || null,
        is_pro: true,
      };

      const res = await dispatchPro3DayDigest(prefs, { force: true });
      return NextResponse.json({
        success: res.success,
        message: res.success
          ? `Curated 3-day digest sent to ${normEmail} with ${res.jobsCount} matching positions!`
          : `Failed sending digest: ${res.error}`,
        jobsCount: res.jobsCount,
        error: res.error,
      });
    }

    // Save updated preferences
    const rawInputs = Array.isArray(body.selectedCategories)
      ? (body.selectedCategories as string[])
      : Array.isArray(body.selected_categories)
      ? (body.selected_categories as string[])
      : Array.isArray(body.targetRoles)
      ? (body.targetRoles as string[])
      : Array.isArray(target_roles)
      ? (target_roles as string[])
      : [];
    const normalizedCategories = normalizeCategoryIds(rawInputs);
    const roles = normalizedCategories.length > 0 ? normalizedCategories : rawInputs;

    const hasMinSalary = min_salary !== undefined && min_salary !== null && min_salary !== "";
    const parsedSalary = hasMinSalary ? Number(min_salary) : undefined;
    const validSalary =
      parsedSalary !== undefined && Number.isFinite(parsedSalary) ? parsedSalary : undefined;
    const hasPreferredLocationField = typeof preferred_location === "string";
    const validLocation = hasPreferredLocationField
      ? preferred_location.trim() || "Worldwide"
      : undefined;

    const rawWorkplace =
      typeof body.workplaceType === "string"
        ? body.workplaceType
        : typeof body.workplace_type === "string"
        ? body.workplace_type
        : undefined;
    const validWorkplace =
      rawWorkplace === "all" ||
      rawWorkplace === "remote" ||
      rawWorkplace === "hybrid" ||
      rawWorkplace === "on-site"
        ? rawWorkplace
        : undefined;

    const rawExperience =
      typeof body.experienceLevel === "string"
        ? body.experienceLevel
        : typeof body.experience_level === "string"
        ? body.experience_level
        : undefined;
    const validExperience =
      rawExperience === "all" ||
      rawExperience === "entry" ||
      rawExperience === "mid" ||
      rawExperience === "senior"
        ? rawExperience
        : undefined;

    const resolvedSalary = validSalary ?? profile?.min_salary ?? pass?.min_salary ?? 0;
    const resolvedLocation =
      validLocation ?? profile?.preferred_location ?? pass?.preferred_location ?? "Worldwide";
    const workplaceFields = validWorkplace
      ? mapWorkplaceTypeToProfileFields(validWorkplace)
      : undefined;
    const resolvedSeniority = validExperience
      ? mapExperienceLevelToSeniority(validExperience)
      : undefined;

    if (pass) {
      await updateCandidatePassPreferences(normEmail, {
        selected_categories: normalizedCategories,
        target_roles: roles,
        ...(validSalary !== undefined ? { min_salary: validSalary } : {}),
        ...(validLocation !== undefined ? { preferred_location: validLocation } : {}),
      });
    }

    const profileId =
      profile?.clerk_user_id ||
      `usr_email_${Buffer.from(normEmail).toString("base64url").slice(0, 24)}`;
    const savedProfile = await saveUserProfile({
      clerk_user_id: profileId,
      email: normEmail,
      target_roles: roles,
      ...(validSalary !== undefined ? { min_salary: validSalary } : {}),
      ...(validLocation !== undefined ? { preferred_location: validLocation } : {}),
      ...(workplaceFields ? workplaceFields : {}),
      ...(resolvedSeniority !== undefined ? { seniority: resolvedSeniority } : {}),
      onboarding_completed: profile?.onboarding_completed ?? false,
    });

    const userPreferences = {
      selectedCategories: normalizedCategories,
      minSalary: resolvedSalary,
      preferredLocation: normalizePreferredLocation(resolvedLocation),
      workplaceType: mapWorkArrangementToWorkplaceType(
        savedProfile.work_arrangement,
        savedProfile.work_type
      ),
      experienceLevel: mapSeniorityToExperienceLevel(savedProfile.seniority),
    };

    return NextResponse.json({
      success: true,
      message: "Preferences updated. You will receive matching jobs every 3 days.",
      selectedCategories: normalizedCategories,
      userPreferences,
      preferences: {
        target_roles: roles,
        selected_categories: normalizedCategories,
        min_salary: resolvedSalary,
        preferred_location: resolvedLocation,
        interval_days: 3,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Digest Preferences POST Error]:", err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
