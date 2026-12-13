import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import {
  saveUserProfile,
  getUserProfile,
  getUserProfileByEmail,
  getLiveMatchingJobsCount,
} from "@/lib/user-profiles-repository";
import {
  getActiveCandidatePass,
  updateCandidatePassPreferences,
} from "@/lib/candidate-passes-repository";
import { notifyUserOnboarding } from "@/lib/telegram";
import { normalizeCategoryIds } from "@/lib/constants";
import {
  SESSION_COOKIE_NAME,
  signSessionEmail,
  resolveVerifiedRequestAuth,
} from "@/lib/job-sanitizer";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const workArrangement = searchParams.get("workArrangement") || "remote_global";
    const roles = searchParams.get("roles") ? searchParams.get("roles")!.split(",") : [];
    const minSalary = searchParams.get("minSalary") ? parseInt(searchParams.get("minSalary")!, 10) : 90000;
    const hybridCity = searchParams.get("hybridCity") || "";

    const matchCount = await getLiveMatchingJobsCount({
      workArrangement,
      targetRoles: roles,
      minSalary,
      hybridCity,
    });

    let userProfile = null;
    try {
      const { userId } = await auth();
      if (userId) {
        userProfile = await getUserProfile(userId);
      }
    } catch {
      // Auth optional for match count preview
    }

    return NextResponse.json({
      success: true,
      matchCount,
      profile: userProfile,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ success: false, error: "Invalid request body" }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const isCompleted = body.onboardingCompleted !== undefined ? Boolean(body.onboardingCompleted) : true;
    const isProd = process.env.NODE_ENV === "production";

    const {
      clerkUserId: authUserId,
      verifiedClerkEmail,
      ownedClerkEmails,
      verifiedSessionEmail,
    } = await resolveVerifiedRequestAuth(req);

    const requestedEmail =
      typeof body.email === "string" && body.email.trim()
        ? body.email.toLowerCase().trim()
        : undefined;

    if (isProd && requestedEmail) {
      const ownsEmail =
        ownedClerkEmails.has(requestedEmail) || verifiedSessionEmail === requestedEmail;
      if (!ownsEmail) {
        return NextResponse.json(
          { success: false, error: "Authentication required" },
          { status: 401 }
        );
      }
    }

    const rawEmail: string | undefined = isProd
      ? requestedEmail || verifiedClerkEmail || verifiedSessionEmail || undefined
      : verifiedClerkEmail || requestedEmail || verifiedSessionEmail || undefined;
    const userEmail: string | undefined = rawEmail ? rawEmail.toLowerCase().trim() : undefined;

    const clientClerkUserId =
      !isProd && typeof body.clerk_user_id === "string" ? body.clerk_user_id : undefined;

    const existingByEmail =
      !authUserId && !clientClerkUserId && userEmail
        ? await getUserProfileByEmail(userEmail)
        : null;
    const userId: string =
      authUserId ||
      clientClerkUserId ||
      existingByEmail?.clerk_user_id ||
      `usr_guest_${Date.now()}`;

    // Never trust client-supplied body.isPro; verify server-side active candidate pass only
    const activePass = userEmail ? await getActiveCandidatePass(userEmail) : null;
    const serverIsPro = Boolean(activePass && activePass.status === "active");

    const rawCategories = [
      ...(Array.isArray(body.selectedCategories) ? body.selectedCategories : []),
      ...(Array.isArray(body.targetRoles) ? body.targetRoles : []),
    ];
    const normalizedCategories = normalizeCategoryIds(rawCategories);
    const targetRolesToSave =
      normalizedCategories.length > 0
        ? normalizedCategories
        : Array.isArray(body.targetRoles)
        ? body.targetRoles
        : [];

    const workType = typeof body.workType === "string" && body.workType ? body.workType : "100% Remote Anywhere";
    let workArrangement: "remote_global" | "remote_regional" | "hybrid_high_pay" | "both" =
      body.workArrangement === "remote_global" ||
      body.workArrangement === "remote_regional" ||
      body.workArrangement === "hybrid_high_pay" ||
      body.workArrangement === "both"
        ? body.workArrangement
        : "remote_global";
    if (workType.includes("Hybrid")) {
      workArrangement = "hybrid_high_pay";
    } else if (workType.includes("Region-Locked")) {
      workArrangement = "remote_regional";
    } else if (workType.includes("Both")) {
      workArrangement = "both";
    }

    const profile = await saveUserProfile({
      clerk_user_id: userId,
      email: userEmail,
      work_type: workType,
      work_arrangement: workArrangement,
      target_roles: targetRolesToSave as string[],
      skills: Array.isArray(body.skills) ? (body.skills as string[]) : [],
      seniority: typeof body.seniority === "string" && body.seniority ? body.seniority : "Mid-level",
      min_salary: body.minSalary ? Number(body.minSalary) : 90000,
      preferred_location:
        typeof body.preferredLocation === "string" && body.preferredLocation
          ? body.preferredLocation
          : "Worldwide",
      hybrid_city: typeof body.hybridCity === "string" && body.hybridCity ? body.hybridCity : undefined,
      hybrid_country:
        typeof body.hybridCountry === "string" && body.hybridCountry ? body.hybridCountry : undefined,
      resume_text: typeof body.resumeText === "string" ? body.resumeText : "",
      frustrations: Array.isArray(body.frustrations) ? (body.frustrations as string[]) : [],
      platforms_tried: Array.isArray(body.platformsTried) ? (body.platformsTried as string[]) : [],
      is_pro: serverIsPro,
      ...(serverIsPro && activePass?.plan ? { pro_plan: activePass.plan } : {}),
      onboarding_completed: isCompleted,
    });

    if (activePass && userEmail && normalizedCategories.length > 0) {
      await updateCandidatePassPreferences(userEmail, {
        selected_categories: normalizedCategories,
        target_roles: targetRolesToSave as string[],
      });
    }

    // Update Clerk user's publicMetadata if Clerk is available, user is authenticated, and onboarding is completed
    if (isCompleted && userId && !userId.startsWith("usr_guest_")) {
      try {
        const client = await clerkClient();
        await client.users.updateUserMetadata(userId, {
          publicMetadata: {
            onboardingComplete: true,
            workArrangement,
            isPro: serverIsPro,
          },
        });
      } catch (clerkErr) {
        console.warn("[Onboarding API] Clerk user metadata update notice:", clerkErr);
      }
    }

    // Send Admin Telegram lead notification
    notifyUserOnboarding({
      flow: "candidate_13_step",
      email: userEmail,
      targetRoles: Array.isArray(body.targetRoles) ? (body.targetRoles as string[]) : undefined,
      experienceLevel: typeof body.seniority === "string" ? body.seniority : undefined,
      salaryExpectation: `$${body.minSalary || 90000}+`,
      jobTypes: [workType],
      frustrations: Array.isArray(body.frustrations) ? (body.frustrations as string[]) : undefined,
      platformsTried: Array.isArray(body.platformsTried) ? (body.platformsTried as string[]) : undefined,
      hasResume: body.resumeText ? "Yes (Uploaded)" : "No",
      selectedPlan: body.planId ? `${body.planId}` : serverIsPro ? (activePass?.plan || "pro") : "free",
    }).catch((err) => console.warn("[Telegram Lead Alert Notice]:", err));

    const matchCount = await getLiveMatchingJobsCount({
      workArrangement,
      targetRoles: targetRolesToSave as string[],
      minSalary: body.minSalary ? Number(body.minSalary) : 90000,
      hybridCity: typeof body.hybridCity === "string" ? body.hybridCity : undefined,
    });

    const response = NextResponse.json({
      success: true,
      profile,
      selectedCategories: normalizedCategories,
      matchCount,
    });

    const canMintSession =
      Boolean(userEmail && userEmail.includes("@")) &&
      (!isProd ||
        (userEmail !== undefined &&
          (ownedClerkEmails.has(userEmail) || verifiedSessionEmail === userEmail)));

    if (canMintSession && userEmail) {
      response.cookies.set(SESSION_COOKIE_NAME, signSessionEmail(userEmail), {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 31536000,
        secure: process.env.NODE_ENV === "production",
      });
    }

    // Set persistence cookies only when onboarding is completed
    if (isCompleted) {
      response.cookies.set("onboarding_completed", "true", {
        path: "/",
        maxAge: 31536000,
        sameSite: "lax",
      });
      response.cookies.set("rwd_onboarding_completed", "true", {
        path: "/",
        maxAge: 31536000,
        sameSite: "lax",
      });
    }

    return response;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Onboarding API] error:", err);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
