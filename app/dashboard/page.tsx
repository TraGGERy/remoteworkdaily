"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Job } from "@/lib/types";
import { ROLE_CATEGORIES, normalizeCategoryIds } from "@/lib/constants";
import { formatSalary, timeAgo } from "@/lib/utils";
import {
  TrackedJob,
  ApplicationStatus,
  getTrackedJobs,
  updateJobStatus,
  updateJobNotes,
  removeTrackedJob,
  TRACKER_UPDATED_EVENT,
} from "@/lib/candidate-tracker";
import { useSubscription } from "@/components/auth/subscription-context";
import { useAppAuth } from "@/components/auth/auth-provider";
import { fetchUnmaskedJobById } from "@/components/job-board/company-name-gate";
import {
  Briefcase,
  Bookmark,
  Eye,
  Send,
  Plus,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ShieldCheck,
  Zap,
  CreditCard,
  Settings,
  AlertTriangle,
  RefreshCw,
  Trash2,
  Mail,
  Clock,
  Sparkles,
  Award,
  MessageSquare,
  Lock,
  LogOut,
  UserCheck,
  KeyRound,
} from "lucide-react";

type DashboardTab = "tracker" | "subscription" | "settings" | "employer";

const SELECTABLE_CATEGORIES = ROLE_CATEGORIES.filter((c) => c.id !== "all");
const MASKED_COMPANY_VALUES = new Set(["", "hidden company", "verified employer", "•••••• ••••"]);

const TRACKER_STATUS_META: Record<
  ApplicationStatus,
  { label: string; badgeClass: string }
> = {
  saved: {
    label: "Saved",
    badgeClass:
      "bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700",
  },
  applied: {
    label: "Applied",
    badgeClass:
      "bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800",
  },
  interviewing: {
    label: "Interviewing",
    badgeClass:
      "bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-800",
  },
  offer: {
    label: "Offer",
    badgeClass:
      "bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300/70 dark:border-emerald-800",
  },
  rejected: {
    label: "Rejected",
    badgeClass:
      "bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900",
  },
};

export default function DashboardPage() {
  const router = useRouter();
  const {
    isSignedIn,
    isOnboardingCompleted,
    isLoading,
    userEmail,
    hasActiveSubscription,
    subscriptionPlan,
    passDaysRemaining,
    selectedCategories,
    updateSelectedCategories,
    cancelSubscription,
    deleteAccount,
    openUpgradeModal,
    refreshSubscription,
    signOutSession,
    simulateSubscription,
  } = useSubscription();

  const { isConfigured } = useAppAuth();

  const [activeTab, setActiveTab] = useState<DashboardTab>("tracker");

  // Unauthenticated Preview Restore Pass State
  const [restoreEmail, setRestoreEmail] = useState("");
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Saved Jobs & Application Tracker State
  const [trackedJobs, setTrackedJobs] = useState<TrackedJob[]>([]);
  const [trackerFilter, setTrackerFilter] = useState<"all" | ApplicationStatus>("all");
  const [hydratedJobsMap, setHydratedJobsMap] = useState<Record<string, Job>>({});
  const hydratedAttemptedRef = useRef<Set<string>>(new Set());

  // Redirect State (b): Signed-In, Not Onboarded -> /onboarding
  useEffect(() => {
    if (isLoading) return;
    if (isSignedIn && !isOnboardingCompleted) {
      router.replace("/onboarding");
    }
  }, [isLoading, isSignedIn, isOnboardingCompleted, router]);

  useEffect(() => {
    const syncTracker = () => setTrackedJobs(getTrackedJobs());
    syncTracker();
    window.addEventListener(TRACKER_UPDATED_EVENT, syncTracker);
    window.addEventListener("storage", syncTracker);
    return () => {
      window.removeEventListener(TRACKER_UPDATED_EVENT, syncTracker);
      window.removeEventListener("storage", syncTracker);
    };
  }, []);

  // Re-hydrate saved tracker jobs with real company names & applyUrls when paid access is active
  useEffect(() => {
    if (!hasActiveSubscription || trackedJobs.length === 0) return;

    const jobsToHydrate = trackedJobs.filter((item) => {
      const normalizedCompany = (item.company || "").trim().toLowerCase();
      const needsCompany = MASKED_COMPANY_VALUES.has(normalizedCompany);
      const needsUrl = !item.applyUrl || item.applyUrl === "#unlock-company";
      return (needsCompany || needsUrl) && !hydratedAttemptedRef.current.has(item.jobId);
    });

    if (jobsToHydrate.length === 0) return;

    let cancelled = false;
    jobsToHydrate.forEach((item) => {
      hydratedAttemptedRef.current.add(item.jobId);
      fetchUnmaskedJobById(item.jobId).then((resolved) => {
        if (cancelled || !resolved) return;
        setHydratedJobsMap((prev) => ({ ...prev, [item.jobId]: resolved }));
        // Also persist unmasked fields into localStorage tracker
        if (typeof window !== "undefined") {
          try {
            const raw = window.localStorage.getItem("rwd_candidate_job_tracker_v1");
            if (raw) {
              const parsed = JSON.parse(raw);
              if (Array.isArray(parsed)) {
                const updated = parsed.map((entry: TrackedJob) =>
                  entry.jobId === item.jobId
                    ? {
                        ...entry,
                        company: resolved.company || entry.company,
                        applyUrl: resolved.applyUrl || entry.applyUrl,
                        slug: resolved.slug || entry.slug,
                      }
                    : entry
                );
                window.localStorage.setItem("rwd_candidate_job_tracker_v1", JSON.stringify(updated));
              }
            }
          } catch {
            // ignore storage errors
          }
        }
      });
    });

    return () => {
      cancelled = true;
    };
  }, [hasActiveSubscription, trackedJobs]);

  const handleTrackerStatusChange = (jobId: string, status: ApplicationStatus) => {
    setTrackedJobs(updateJobStatus(jobId, status));
  };

  const handleTrackerNotesChange = (jobId: string, notes: string) => {
    setTrackedJobs(updateJobNotes(jobId, notes));
  };

  const handleRemoveTracked = (jobId: string) => {
    setTrackedJobs(removeTrackedJob(jobId));
  };

  const filteredTrackedJobs =
    trackerFilter === "all"
      ? trackedJobs
      : trackedJobs.filter((j) => j.status === trackerFilter);

  const savedCount = trackedJobs.filter((j) => j.status === "saved").length;
  const appliedCount = trackedJobs.filter((j) => j.status === "applied").length;
  const interviewOrOfferCount = trackedJobs.filter(
    (j) => j.status === "interviewing" || j.status === "offer"
  ).length;

  // Employer Jobs State
  const [employerEmail, setEmployerEmail] = useState<string>("");
  const [emailInput, setEmailInput] = useState<string>("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [totalViews, setTotalViews] = useState(0);
  const [totalApplies, setTotalApplies] = useState(0);

  // Cancellation State
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelSuccess, setCancelSuccess] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);

  // Account Deletion State
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState(false);

  // Settings & Canonical Categories State
  const [dailyDigest, setDailyDigest] = useState(true);
  const [instantAlerts, setInstantAlerts] = useState(true);
  const [settingsSaved, setSettingsSaved] = useState(false);

  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>(() => {
    if (selectedCategories && selectedCategories.length > 0) {
      return normalizeCategoryIds(selectedCategories);
    }
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("rwd_selected_categories");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return normalizeCategoryIds(parsed);
          }
        }
      } catch {}
    }
    return ["dev", "marketing"];
  });
  const [lastDigestSent, setLastDigestSent] = useState<string | null>(null);
  const [digestMatchCount, setDigestMatchCount] = useState<number>(0);
  const [isSendingTestDigest, setIsSendingTestDigest] = useState(false);
  const [testDigestStatus, setTestDigestStatus] = useState<string | null>(null);

  // Keep category selection synced with SubscriptionContext when it resolves
  useEffect(() => {
    if (selectedCategories && selectedCategories.length > 0) {
      const normalized = normalizeCategoryIds(selectedCategories);
      if (normalized.length > 0) {
        setTimeout(() => {
          setSelectedCategoryIds(normalized);
        }, 0);
      }
    }
  }, [selectedCategories]);

  // Initialize employer email from user context or localStorage
  useEffect(() => {
    const saved = localStorage.getItem("remotework_employer_email");
    const emailToUse = userEmail || saved || localStorage.getItem("remotework_user_email") || "";
    if (emailToUse) {
      setTimeout(() => {
        setEmployerEmail(emailToUse);
        setEmailInput(emailToUse);
      }, 0);
    }
  }, [userEmail]);

  // Fetch real employer jobs when employerEmail changes
  useEffect(() => {
    if (!employerEmail || !isSignedIn) {
      setTimeout(() => {
        setJobs([]);
        setTotalViews(0);
        setTotalApplies(0);
      }, 0);
      return;
    }

    setTimeout(() => {
      setLoadingJobs(true);
    }, 0);
    fetch(`/api/employer/jobs?email=${encodeURIComponent(employerEmail.trim())}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.jobs) {
          setJobs(data.jobs);
          setTotalViews(data.totalViews || 0);
          setTotalApplies(data.totalApplies || 0);
        } else {
          setJobs([]);
          setTotalViews(0);
          setTotalApplies(0);
        }
      })
      .catch((err) => {
        console.error("Error fetching employer jobs:", err);
        setJobs([]);
      })
      .finally(() => setLoadingJobs(false));
  }, [employerEmail, isSignedIn]);

  const handleLookupEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput || !emailInput.includes("@")) return;
    const clean = emailInput.trim().toLowerCase();
    setEmployerEmail(clean);
    localStorage.setItem("remotework_employer_email", clean);
  };

  const activeCandidateEmail =
    userEmail ||
    (typeof window !== "undefined" ? localStorage.getItem("remotework_user_email") || "" : "");

  // Load 3-day digest preferences for active candidate
  useEffect(() => {
    if (!isSignedIn || !activeCandidateEmail || !activeCandidateEmail.includes("@")) return;
    fetch(`/api/user/digest-preferences?email=${encodeURIComponent(activeCandidateEmail.trim())}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.preferences) {
          const incoming =
            Array.isArray(data.selectedCategories) && data.selectedCategories.length > 0
              ? data.selectedCategories
              : Array.isArray(data.preferences.selected_categories) &&
                data.preferences.selected_categories.length > 0
              ? data.preferences.selected_categories
              : Array.isArray(data.preferences.target_roles) &&
                data.preferences.target_roles.length > 0
              ? data.preferences.target_roles
              : [];
          const normalized = normalizeCategoryIds(incoming);
          if (normalized.length > 0) {
            setSelectedCategoryIds(normalized);
            try {
              localStorage.setItem("rwd_selected_categories", JSON.stringify(normalized));
            } catch {}
          }
          setLastDigestSent(data.preferences.last_digest_sent_at || null);
          setDigestMatchCount(data.preferences.matching_jobs_count || 0);
        }
      })
      .catch((err) => console.error("Error loading digest preferences:", err));
  }, [isSignedIn, activeCandidateEmail]);

  const toggleCategory = (categoryId: string) => {
    setSelectedCategoryIds((prev) => {
      const exists = prev.includes(categoryId);
      const updated = exists ? prev.filter((id) => id !== categoryId) : [...prev, categoryId];
      return updated.length > 0 ? updated : [categoryId];
    });
  };

  const handleRestoreAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = restoreEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setRestoreMessage({ type: "error", text: "Please enter a valid email address." });
      return;
    }

    setIsRestoring(true);
    setRestoreMessage(null);
    try {
      const sessionRes = await fetch("/api/user/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: cleanEmail }),
      });

      const sessionData: {
        success?: boolean;
        onboardingCompleted?: boolean;
        hasActiveSubscription?: boolean;
        selectedCategories?: string[];
        error?: string;
      } = await sessionRes.json().catch(() => ({}));

      if (!sessionRes.ok) {
        setRestoreMessage({
          type: "error",
          text:
            sessionRes.status === 401 || sessionRes.status === 403
              ? "Please sign in with your Clerk account first to verify your email and restore access."
              : sessionData.error ||
                "Unable to restore access for that email. Please sign in or start onboarding.",
        });
        return;
      }

      if (typeof window !== "undefined") {
        localStorage.setItem("remotework_user_email", cleanEmail);
        if (sessionData.onboardingCompleted) {
          localStorage.setItem("rwd_onboarding_completed", "true");
          sessionStorage.setItem("rwd_onboarding_completed", "true");
          document.cookie =
            "rwd_onboarding_completed=true; path=/; max-age=31536000; SameSite=Lax";
        }
        if (
          Array.isArray(sessionData.selectedCategories) &&
          sessionData.selectedCategories.length > 0
        ) {
          localStorage.setItem(
            "rwd_selected_categories",
            JSON.stringify(normalizeCategoryIds(sessionData.selectedCategories))
          );
        }
        if (sessionData.hasActiveSubscription) {
          simulateSubscription(true, "monthly");
        } else {
          localStorage.removeItem("remotework_active_subscription");
        }
      }

      await refreshSubscription();
      setRestoreMessage({
        type: "success",
        text: sessionData.hasActiveSubscription
          ? "Active Direct ATS Pass restored! Unlocking your account..."
          : "Account session restored! Redirecting...",
      });

      if (!sessionData.onboardingCompleted) {
        router.push("/onboarding");
      }
    } catch {
      setRestoreMessage({
        type: "error",
        text: "Network error while restoring access. Please try again.",
      });
    } finally {
      setIsRestoring(false);
    }
  };

  const handleSendTestDigest = async () => {
    if (!activeCandidateEmail) {
      alert("Please enter your account email first.");
      return;
    }
    setIsSendingTestDigest(true);
    setTestDigestStatus(null);
    try {
      const res = await fetch("/api/user/digest-preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: activeCandidateEmail,
          selectedCategories: selectedCategoryIds,
          target_roles: selectedCategoryIds,
          action: "send_test_digest",
        }),
      });
      const data = await res.json();
      if (data.success) {
        setTestDigestStatus(
          `Digest successfully delivered to ${activeCandidateEmail} (${data.jobsCount || 0} matching jobs)!`
        );
        setLastDigestSent(new Date().toISOString());
      } else {
        setTestDigestStatus(
          `Notice: ${data.error || data.message || "Failed to dispatch digest."}`
        );
      }
    } catch (err) {
      console.error(err);
      setTestDigestStatus("Network error triggering test digest.");
    } finally {
      setIsSendingTestDigest(false);
    }
  };

  const handleCancelSubscription = async () => {
    setIsCancelling(true);
    try {
      const ok = await cancelSubscription();
      if (ok) {
        setCancelSuccess(true);
        setShowCancelConfirm(false);
        await refreshSubscription();
      } else {
        alert("Could not process cancellation. Please contact support@remoteworkdaily.com.");
      }
    } catch (err) {
      console.error(err);
      alert("Network error. Please try again.");
    } finally {
      setIsCancelling(false);
    }
  };

  const handleCancelPlanFromDelete = async () => {
    setIsCancelling(true);
    try {
      const ok = await cancelSubscription();
      if (ok) {
        setCancelSuccess(true);
        await refreshSubscription();
      } else {
        alert("Could not process cancellation. Please contact support@remoteworkdaily.com.");
      }
    } catch (err) {
      console.error(err);
      alert("Network error. Please try again.");
    } finally {
      setIsCancelling(false);
    }
  };

  const handleExecuteDeleteAccount = async (cancelPlanFirst = false) => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const targetEmail = userEmail || employerEmail || emailInput || undefined;
      const res = await deleteAccount({ cancelPlanFirst, email: targetEmail });
      if (!res.success) {
        setDeleteError(res.error || "Failed to delete account.");
        return;
      }

      setDeleteSuccess(true);

      setTimeout(async () => {
        const win = window as unknown as { Clerk?: { signOut: () => Promise<void> } };
        if (typeof window !== "undefined" && win.Clerk) {
          try {
            await win.Clerk.signOut();
          } catch {
            // fallback
          }
        }
        router.push("/?deleted=account");
      }, 1400);
    } catch (err) {
      console.error("Account deletion failed:", err);
      setDeleteError("A network error occurred while deleting your account. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleOpenStripePortal = async () => {
    const email = userEmail || employerEmail || localStorage.getItem("remotework_user_email");
    if (!email) {
      alert("Please provide an email to open your billing portal.");
      return;
    }
    setPortalLoading(true);
    try {
      const res = await fetch("/api/user/subscription/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert(data.message || "Customer billing portal is in standard mode.");
      }
    } catch (err) {
      console.error("Portal error:", err);
      alert("Unable to open billing portal. Please check your connection.");
    } finally {
      setPortalLoading(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeCategoryIds(selectedCategoryIds);
    await updateSelectedCategories(normalized);

    if (activeCandidateEmail && activeCandidateEmail.includes("@")) {
      try {
        const res = await fetch(
          `/api/user/digest-preferences?email=${encodeURIComponent(activeCandidateEmail.trim())}`
        );
        if (res.ok) {
          const data = await res.json();
          if (data.preferences?.matching_jobs_count !== undefined) {
            setDigestMatchCount(data.preferences.matching_jobs_count);
          }
        }
      } catch (err) {
        console.error("Error refreshing digest match count:", err);
      }
    }

    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 2500);
  };

  const handleSignOut = async () => {
    await signOutSession();
    const win = window as unknown as { Clerk?: { signOut: () => Promise<void> } };
    if (typeof window !== "undefined" && win.Clerk) {
      try {
        await win.Clerk.signOut();
      } catch {
        // ignore
      }
    }
    router.push("/");
  };

  const browseCategoriesHref =
    selectedCategoryIds.length > 0
      ? `/?categories=${encodeURIComponent(selectedCategoryIds.join(","))}`
      : "/";

  const planNameFormatted =
    subscriptionPlan === "starter"
      ? "7-Day Starter Pass (legacy, one-time)"
      : subscriptionPlan === "weekly"
      ? "Weekly ($3.99/week)"
      : subscriptionPlan === "lifetime"
      ? "Lifetime All-Access ($29.99 one-time)"
      : subscriptionPlan === "monthly"
      ? "Monthly Pro ($9.99/month)"
      : "Active Candidate Pass";

  // Loading guard while auth/subscription settles
  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 text-center space-y-3">
        <RefreshCw className="w-6 h-6 animate-spin text-[#FF4742] mx-auto" />
        <p className="text-sm font-semibold text-neutral-500 dark:text-neutral-400">
          Loading your account dashboard...
        </p>
      </div>
    );
  }

  // State (b): Signed-In, Not Onboarded -> redirect to mandatory onboarding
  if (isSignedIn && !isOnboardingCompleted) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
          <Sparkles className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-black text-neutral-900 dark:text-white">
          Finishing your personalized job setup...
        </h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          Select your job categories in our quick 60-second onboarding before managing your account.
        </p>
        <Link
          href="/onboarding"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-blue-600 text-white hover:bg-blue-700 transition-colors"
        >
          <span>Continue to Onboarding &rarr;</span>
        </Link>
      </div>
    );
  }

  // State (a): Unauthenticated Visitor -> Conversion-focused Account Management Preview (No hard login wall)
  if (!isSignedIn) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-900 dark:hover:text-white mb-4 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to remote jobs</span>
          </Link>

          <div className="rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-gradient-to-br from-white via-neutral-50 to-red-50/40 dark:from-neutral-900 dark:via-neutral-900 dark:to-red-950/20 p-6 sm:p-10 shadow-sm space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-xs font-black uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Account Management Preview</span>
                </div>
                <h1 className="text-2xl sm:text-4xl font-black text-neutral-900 dark:text-white tracking-tight leading-tight">
                  Your Personal Direct ATS Career Hub
                </h1>
                <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  Complete quick onboarding to save your target job categories, track saved &amp; applied roles, and unlock every blurred company name from $3.99/week.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
                <Link
                  href="/onboarding"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-black bg-[#FF4742] text-white hover:bg-[#e03a35] shadow-lg shadow-red-500/20 transition-all"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Get Matched &amp; Start Onboarding &rarr;</span>
                </Link>
                <div className="flex items-center gap-2">
                  <Link
                    href="/sign-up"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:opacity-90 transition-opacity"
                  >
                    <span>Sign Up Free</span>
                  </Link>
                  <Link
                    href="/sign-in"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                  >
                    <span>Sign In</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Preview Grid: What Members Unlock */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Card 1: Direct Company Names Preview */}
          <div className="p-6 rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-[#FF4742]">
                Direct ATS Access
              </span>
              <button
                type="button"
                onClick={openUpgradeModal}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300/60 hover:bg-[#FF4742] hover:text-white transition-colors cursor-pointer"
              >
                <Lock className="w-3 h-3" />
                <span>Unlock Companies</span>
              </button>
            </div>
            <h2 className="text-lg font-extrabold text-neutral-900 dark:text-white">
              Reveal Every Blurred Company &amp; Hiring Link
            </h2>
            <div className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/50 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-sm text-neutral-900 dark:text-white">
                  Senior Staff Software Engineer
                </span>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  $175k - $220k
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-neutral-500">
                <span className="font-semibold blur-[5px] select-none">Verified Employer</span>
                <button
                  type="button"
                  onClick={openUpgradeModal}
                  className="text-[11px] font-black text-[#FF4742] hover:underline cursor-pointer"
                >
                  Upgrade to unlock &rarr;
                </button>
              </div>
            </div>
          </div>

          {/* Card 2: Interactive Category Stream Preview */}
          <div className="p-6 rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm space-y-4">
            <span className="text-xs font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Curated Category Preferences
            </span>
            <h2 className="text-lg font-extrabold text-neutral-900 dark:text-white">
              Pick Your Job Categories &amp; Browse Latest Daily Roles
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Jump directly into today&apos;s newest remote postings or save your categories during onboarding:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SELECTABLE_CATEGORIES.slice(0, 8).map((cat) => (
                <Link
                  key={cat.id}
                  href={`/?categories=${encodeURIComponent(cat.id)}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 hover:border-[#FF4742] hover:text-[#FF4742] transition-colors"
                >
                  <span>{cat.icon}</span>
                  <span>{cat.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Restore Existing Pass / Session Card */}
        <div className="p-6 sm:p-7 rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <div className="flex items-center gap-2 text-neutral-900 dark:text-white font-extrabold text-base">
              <KeyRound className="w-4 h-4 text-[#FF4742]" />
              <h2>Already subscribed or onboarded? Restore Existing Pass</h2>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Enter the email tied to your Direct ATS Pass or onboarding profile to restore access in this browser.
            </p>
          </div>

          <form onSubmit={handleRestoreAccess} className="w-full lg:w-auto space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                required
                value={restoreEmail}
                onChange={(e) => setRestoreEmail(e.target.value)}
                placeholder="you@example.com"
                className="px-3.5 py-2.5 text-sm rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-none focus:border-[#FF4742] sm:w-64"
              />
              <button
                type="submit"
                disabled={isRestoring}
                className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isRestoring ? "Restoring..." : "Restore Existing Pass"}
              </button>
            </div>
            {restoreMessage && (
              <p
                className={`text-xs font-semibold ${
                  restoreMessage.type === "success"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                {restoreMessage.text}
              </p>
            )}
          </form>
        </div>
      </div>
    );
  }

  // States (c) and (d): Signed-In & Onboarded Account Management
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-900 dark:hover:text-white mb-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to remote jobs</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white tracking-tight">
            Account &amp; Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Manage your Remote Work Daily Pro access, saved job categories, and account settings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={browseCategoriesHref}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-[#FF4742] text-white hover:bg-[#e03a35] shadow-md shadow-red-500/20 active:scale-95 transition-all"
          >
            <Sparkles className="w-4 h-4" />
            <span>Browse My Categories &rarr;</span>
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {/* Account Summary Strip (Always visible in States c & d) */}
      <div className="mb-6 p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-[#FF4742] shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-extrabold text-neutral-900 dark:text-white">
                {activeCandidateEmail || "Verified Candidate"}
              </span>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                  hasActiveSubscription
                    ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300/50"
                    : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700"
                }`}
              >
                {hasActiveSubscription ? `${planNameFormatted} • Active` : "Free Preview"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              <span>
                Categories:{" "}
                <strong className="text-neutral-800 dark:text-neutral-200">
                  {selectedCategoryIds.length > 0
                    ? selectedCategoryIds
                        .map((id) => ROLE_CATEGORIES.find((c) => c.id === id)?.label || id)
                        .join(", ")
                    : "All Roles"}
                </strong>
              </span>
              <span>•</span>
              <Link
                href="/onboarding?retake=true"
                className="text-blue-600 dark:text-blue-400 hover:underline font-semibold"
              >
                Update onboarding
              </Link>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!hasActiveSubscription ? (
            <button
              type="button"
              onClick={openUpgradeModal}
              data-ml-goal="pricing_cta"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black bg-[#FF4742] hover:bg-[#e03a35] text-white shadow-md shadow-red-500/20 active:scale-95 transition-all cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Upgrade to Direct ATS Pass (From $3.99/week)</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleOpenStripePortal}
                disabled={portalLoading}
                className="px-3.5 py-2 rounded-xl text-xs font-bold border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                {portalLoading ? "Loading..." : "Billing Portal"}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("subscription")}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 hover:bg-red-100 transition-colors cursor-pointer"
              >
                Manage / Cancel
              </button>
            </>
          )}
        </div>
      </div>

      {/* 7-Day Starter Pass Countdown & Upgrade Banner */}
      {hasActiveSubscription && subscriptionPlan === "starter" && (
        <div className="mb-6 p-4 sm:p-5 rounded-2xl border-2 border-amber-300/80 dark:border-amber-700/70 bg-gradient-to-r from-amber-50 via-white to-red-50/40 dark:from-amber-950/30 dark:via-neutral-900 dark:to-neutral-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[11px] font-black uppercase">
              <Clock className="w-3.5 h-3.5" />
              <span>
                {passDaysRemaining !== null
                  ? `${passDaysRemaining} ${passDaysRemaining === 1 ? "day" : "days"} left on your 7-Day Starter Pass`
                  : "7-Day Starter Pass Active (No Auto-Renew)"}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-black text-neutral-900 dark:text-white">
              Keep your 6-hour early access &amp; HR emails running
            </h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              Your legacy 7-Day Starter Pass will not renew. Continue anytime with Weekly ($3.99/wk), Monthly Pro ($9.99/mo), or Lifetime Access ($29.99 one-time).
            </p>
          </div>
          <button
            type="button"
            onClick={openUpgradeModal}
            data-ml-goal="pricing_cta"
            className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs sm:text-sm font-black bg-[#FF4742] hover:bg-[#e03a35] text-white shadow-lg shadow-red-500/20 active:scale-95 transition-all"
          >
            <span>Upgrade to Monthly ($9.99) or Lifetime ($29.99) &rarr;</span>
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 mb-8 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab("tracker")}
          className={`px-4 py-3 text-xs sm:text-sm font-bold border-b-2 flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "tracker"
              ? "border-[#FF4742] text-[#FF4742]"
              : "border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
          }`}
        >
          <Bookmark className="w-4 h-4" />
          <span>Saved &amp; Applications ({trackedJobs.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("subscription")}
          className={`px-4 py-3 text-xs sm:text-sm font-bold border-b-2 flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "subscription"
              ? "border-[#FF4742] text-[#FF4742]"
              : "border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Candidate Access &amp; Billing</span>
          {hasActiveSubscription && (
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("settings")}
          className={`px-4 py-3 text-xs sm:text-sm font-bold border-b-2 flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "settings"
              ? "border-[#FF4742] text-[#FF4742]"
              : "border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Settings &amp; Preferences</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("employer")}
          className={`px-4 py-3 text-xs sm:text-sm font-bold border-b-2 flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "employer"
              ? "border-[#FF4742] text-[#FF4742]"
              : "border-transparent text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>Employer Postings ({jobs.length})</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 0: SAVED JOBS & APPLICATION TRACKER (PRIMARY CANDIDATE WORKSPACE)     */}
      {/* ========================================================================= */}
      {activeTab === "tracker" && (
        <div className="space-y-6 animate-in fade-in duration-150">
          {/* Tracker Pipeline Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
              <div className="flex items-center justify-between text-neutral-400 text-[11px] font-bold uppercase tracking-wider">
                <span>Total Tracked</span>
                <Briefcase className="w-4 h-4 text-[#FF4742]" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white mt-2 tabular-nums">
                {trackedJobs.length}
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
              <div className="flex items-center justify-between text-neutral-400 text-[11px] font-bold uppercase tracking-wider">
                <span>Saved</span>
                <Bookmark className="w-4 h-4 text-neutral-500" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white mt-2 tabular-nums">
                {savedCount}
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
              <div className="flex items-center justify-between text-neutral-400 text-[11px] font-bold uppercase tracking-wider">
                <span>Applied</span>
                <Send className="w-4 h-4 text-sky-500" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white mt-2 tabular-nums">
                {appliedCount}
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
              <div className="flex items-center justify-between text-neutral-400 text-[11px] font-bold uppercase tracking-wider">
                <span>Interviews &amp; Offers</span>
                <Award className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-2 tabular-nums">
                {interviewOrOfferCount}
              </div>
            </div>
          </div>

          {/* Filter Pills + Tracked Jobs List */}
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden shadow-sm">
            <div className="p-4 sm:p-5 border-b border-neutral-100 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-extrabold text-sm sm:text-base text-neutral-900 dark:text-white">
                  Your Saved Jobs &amp; Application Pipeline
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Every job you bookmark or apply to is saved automatically here. Update stages as you hear back.
                </p>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(["all", "saved", "applied", "interviewing", "offer", "rejected"] as const).map(
                  (statusKey) => {
                    const count =
                      statusKey === "all"
                        ? trackedJobs.length
                        : trackedJobs.filter((j) => j.status === statusKey).length;
                    const label =
                      statusKey === "all" ? "All" : TRACKER_STATUS_META[statusKey].label;
                    return (
                      <button
                        key={statusKey}
                        type="button"
                        onClick={() => setTrackerFilter(statusKey)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                          trackerFilter === statusKey
                            ? "bg-neutral-900 dark:bg-white text-white dark:text-neutral-900"
                            : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                        }`}
                      >
                        {label} ({count})
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            {filteredTrackedJobs.length === 0 ? (
              <div className="p-10 sm:p-12 text-center space-y-4">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-400">
                  <Bookmark className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-neutral-900 dark:text-white">
                    {trackedJobs.length === 0
                      ? "No saved or applied jobs yet"
                      : `No jobs in "${trackerFilter}" stage`}
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mx-auto mt-1">
                    {trackedJobs.length === 0
                      ? "Click the Bookmark button on any job to save it for later, or click Apply directly to automatically log it in your tracker."
                      : "Switch filter pills above or update a job's status to track your interview progress."}
                  </p>
                </div>
                {trackedJobs.length === 0 && (
                  <Link
                    href={browseCategoriesHref}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#FF4742] text-white hover:bg-[#e03a35] shadow-md shadow-red-500/20"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Browse Verified Remote Jobs</span>
                  </Link>
                )}
              </div>
            ) : (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {filteredTrackedJobs.map((item) => {
                  const meta = TRACKER_STATUS_META[item.status] || TRACKER_STATUS_META.saved;
                  const hydrated = hasActiveSubscription ? hydratedJobsMap[item.jobId] : undefined;
                  const resolvedCompany = hydrated?.company || item.company || "";
                  const resolvedApplyUrl = hydrated?.applyUrl || item.applyUrl;
                  const resolvedSlug = hydrated?.slug || item.slug;
                  const isMaskedCompany =
                    !hasActiveSubscription ||
                    MASKED_COMPANY_VALUES.has(resolvedCompany.trim().toLowerCase());
                  const jobHref = resolvedSlug
                    ? `/jobs/${item.jobId}/${resolvedSlug}`
                    : resolvedApplyUrl;
                  const hasValidPortalUrl =
                    hasActiveSubscription &&
                    Boolean(resolvedApplyUrl) &&
                    resolvedApplyUrl !== "#unlock-company";

                  return (
                    <div
                      key={item.jobId}
                      className="p-4 sm:p-5 flex flex-col gap-3 hover:bg-neutral-50/70 dark:hover:bg-neutral-800/30 transition-colors"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Link
                              href={jobHref}
                              className="font-extrabold text-sm sm:text-base text-neutral-900 dark:text-white hover:text-[#FF4742] transition-colors truncate"
                            >
                              {item.title}
                            </Link>
                            <span
                              className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                            {isMaskedCompany ? (
                              <button
                                type="button"
                                onClick={openUpgradeModal}
                                className="inline-flex items-center gap-1.5 cursor-pointer group"
                                title="Upgrade to unlock verified company name"
                              >
                                <span className="font-semibold text-neutral-700 dark:text-neutral-300 blur-[5px] select-none">
                                  Verified Employer
                                </span>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300/60 group-hover:bg-[#FF4742] group-hover:text-white transition-colors">
                                  <Lock className="w-2.5 h-2.5" />
                                  <span>Unlock</span>
                                </span>
                              </button>
                            ) : (
                              <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                                {resolvedCompany}
                              </span>
                            )}
                            {item.location && (
                              <>
                                <span>•</span>
                                <span>{item.location}</span>
                              </>
                            )}
                            {item.salaryText && (
                              <>
                                <span>•</span>
                                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                  {item.salaryText}
                                </span>
                              </>
                            )}
                            <span>•</span>
                            <span>
                              {item.appliedAt
                                ? `Applied ${timeAgo(item.appliedAt)}`
                                : `Saved ${timeAgo(item.savedAt)}`}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          <select
                            aria-label={`Application status for ${item.title}`}
                            value={item.status}
                            onChange={(e) =>
                              handleTrackerStatusChange(
                                item.jobId,
                                e.target.value as ApplicationStatus
                              )
                            }
                            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-[#FF4742]"
                          >
                            <option value="saved">Saved</option>
                            <option value="applied">Applied</option>
                            <option value="interviewing">Interviewing</option>
                            <option value="offer">Offer</option>
                            <option value="rejected">Rejected</option>
                          </select>

                          {hasValidPortalUrl ? (
                            <a
                              href={resolvedApplyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-xl text-xs font-bold border border-neutral-200 dark:border-neutral-700 hover:border-[#FF4742] text-neutral-700 dark:text-neutral-200 inline-flex items-center gap-1 transition-colors"
                            >
                              <span>Portal</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={openUpgradeModal}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#FF4742]/10 text-[#FF4742] border border-[#FF4742]/30 hover:bg-[#FF4742] hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Lock className="w-3 h-3" />
                              <span>Unlock</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleRemoveTracked(item.jobId)}
                            aria-label={`Remove ${item.title} from tracker`}
                            className="p-1.5 rounded-xl text-neutral-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                            title="Remove from tracker"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Quick Interview / Follow-up Notes */}
                      <div className="flex items-center gap-2">
                        <MessageSquare className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                        <input
                          type="text"
                          value={item.notes || ""}
                          onChange={(e) =>
                            handleTrackerNotesChange(item.jobId, e.target.value)
                          }
                          placeholder="Add quick notes (e.g., messaged hiring manager on LinkedIn, follow up Friday)..."
                          className="w-full px-3 py-1.5 text-xs rounded-lg border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 text-neutral-700 dark:text-neutral-300 placeholder-neutral-400 focus:outline-none focus:border-[#FF4742]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: EMPLOYER JOB POSTINGS (REAL ACTIVE DATA)                          */}
      {/* ========================================================================= */}
      {activeTab === "employer" && (
        <div className="space-y-6 animate-in fade-in duration-150">
          {/* Work Email Switcher Card */}
          <div className="p-4 sm:p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-neutral-700 dark:text-neutral-300 block">
                Listing Management Email
              </span>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Viewing active remote listings associated with:{" "}
                <strong className="text-neutral-900 dark:text-white">{employerEmail || "No email selected"}</strong>
              </p>
            </div>

            <form onSubmit={handleLookupEmail} className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="email"
                placeholder="work-email@company.com"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                required
                className="px-3 py-1.5 text-xs rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-none focus:border-[#FF4742] w-full sm:w-56"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-bold rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:opacity-90 whitespace-nowrap shrink-0 transition-opacity"
              >
                Find Postings
              </button>
            </form>
          </div>

          {/* Real Metrics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
              <div className="flex items-center justify-between text-neutral-400 text-xs font-bold uppercase tracking-wider">
                <span>Active Listings</span>
                <Briefcase className="w-4 h-4 text-[#FF4742]" />
              </div>
              <div className="text-3xl font-black text-neutral-900 dark:text-white mt-2 tabular-nums">
                {jobs.length}
              </div>
              <div className="text-xs text-neutral-500 mt-1">
                {jobs.length > 0 ? "100% Live & Indexed on Google Jobs" : "No active jobs yet"}
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
              <div className="flex items-center justify-between text-neutral-400 text-xs font-bold uppercase tracking-wider">
                <span>Total Views</span>
                <Eye className="w-4 h-4 text-sky-500" />
              </div>
              <div className="text-3xl font-black text-neutral-900 dark:text-white mt-2 tabular-nums">
                {totalViews.toLocaleString()}
              </div>
              <div className="text-xs text-neutral-500 mt-1">
                Across website &amp; syndicated API feeds
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
              <div className="flex items-center justify-between text-neutral-400 text-xs font-bold uppercase tracking-wider">
                <span>Direct Applications</span>
                <Send className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-3xl font-black text-neutral-900 dark:text-white mt-2 tabular-nums">
                {totalApplies.toLocaleString()}
              </div>
              <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                {totalViews > 0 ? `${((totalApplies / totalViews) * 100).toFixed(1)}% conversion rate` : "Awaiting first view"}
              </div>
            </div>
          </div>

          {/* Active Postings Table */}
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden shadow-sm">
            <div className="p-4 sm:p-5 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
              <div>
                <h2 className="font-extrabold text-sm sm:text-base text-neutral-900 dark:text-white">
                  Your Active Remote Listings
                </h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Employer postings are strictly one-time payments for 30 days of visibility (never auto-renews).
                </p>
              </div>
              {employerEmail && (
                <button
                  type="button"
                  onClick={() => setEmployerEmail(employerEmail)}
                  className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded-lg"
                  aria-label="Refresh listings"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingJobs ? "animate-spin text-[#FF4742]" : ""}`} />
                </button>
              )}
            </div>

            <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs sm:text-sm">
              {loadingJobs ? (
                <div className="p-12 text-center text-neutral-400 flex flex-col items-center justify-center gap-2">
                  <RefreshCw className="w-5 h-5 animate-spin text-[#FF4742]" />
                  <span>Loading your listings...</span>
                </div>
              ) : jobs.length === 0 ? (
                <div className="p-12 text-center space-y-4">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-400">
                    <Briefcase className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-neutral-900 dark:text-white">
                      No active listings found for {employerEmail || "this account"}
                    </h3>
                    <p className="text-xs text-neutral-500 max-w-md mx-auto mt-1">
                      If you recently posted a job with a different corporate email, enter it in the switcher above. Otherwise, post your job now to hire verified remote talent.
                    </p>
                  </div>
                  <Link
                    href="/hire-remotely"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#FF4742] text-white hover:bg-[#e03a35] shadow-md shadow-red-500/20"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Post a Remote Job ($249 one-time)</span>
                  </Link>
                </div>
              ) : (
                jobs.map((job) => (
                  <div
                    key={job.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-neutral-900 dark:text-white text-sm sm:text-base">
                          {job.title}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                          Active
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                        <span>{job.company}</span>
                        <span>•</span>
                        <span>{job.location}</span>
                        <span>•</span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency)}
                        </span>
                        <span>•</span>
                        <span>Posted {timeAgo(job.postedAt)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 self-end sm:self-auto text-xs">
                      <div className="text-right">
                        <div className="font-bold text-neutral-900 dark:text-white tabular-nums">
                          {job.viewsCount} views
                        </div>
                        <div className="text-neutral-400 tabular-nums">
                          {job.appliesCount} direct applies
                        </div>
                      </div>

                      <Link
                        href={`/jobs/${job.id}/${job.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 flex items-center gap-1 text-xs font-semibold"
                      >
                        <span>View</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: CANDIDATE ACCESS & SUBSCRIPTION CANCELLATION                      */}
      {/* ========================================================================= */}
      {activeTab === "subscription" && (
        <div className="space-y-6 animate-in fade-in duration-150">
          {/* Active Plan Overview Card */}
          <div className="p-6 rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  Candidate Access Status
                </span>
                <div className="flex items-center gap-2.5 mt-1">
                  <h2 className="text-xl sm:text-2xl font-black text-neutral-900 dark:text-white">
                    {hasActiveSubscription ? planNameFormatted : "Free Candidate Preview"}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                      hasActiveSubscription
                        ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300/40"
                        : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400"
                    }`}
                  >
                    {hasActiveSubscription ? "Active Plan" : "Free Preview (25 Jobs)"}
                  </span>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                  Account: <strong>{userEmail || employerEmail || "Guest Session"}</strong>
                </p>
              </div>

              {!hasActiveSubscription ? (
                <button
                  type="button"
                  onClick={openUpgradeModal}
                  className="px-5 py-3 rounded-xl text-xs sm:text-sm font-bold bg-[#FF4742] text-white hover:bg-[#e03a35] shadow-lg shadow-red-500/20 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  <Zap className="w-4 h-4" />
                  <span>Upgrade to Direct ATS Pass (From $3.99/week)</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenStripePortal}
                    disabled={portalLoading}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 transition-colors"
                  >
                    {portalLoading ? "Loading Portal..." : "Billing & Receipts (Stripe Portal)"}
                  </button>
                </div>
              )}
            </div>

            {/* Included Benefits Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Direct company ATS application links unlocked</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>100% verified salary benchmarks</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Priority candidate alert pipeline</span>
              </div>
            </div>
          </div>

          {/* Cancellation Section */}
          {hasActiveSubscription && (
            <div className="p-6 rounded-3xl border border-red-200 dark:border-red-950/70 bg-red-50/30 dark:bg-red-950/20 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-extrabold text-base text-neutral-900 dark:text-white flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-500" />
                    <span>Cancel Candidate Subscription</span>
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1 max-w-xl leading-relaxed">
                    You can cancel your subscription at any time in 1 click. If you cancel, your subscription will not renew, and you will never be charged again. Your access will remain until the end of your prepaid period.
                  </p>
                </div>

                {!showCancelConfirm ? (
                  <button
                    type="button"
                    onClick={() => setShowCancelConfirm(true)}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 bg-red-100/60 dark:bg-red-950/60 hover:bg-red-200/80 dark:hover:bg-red-900/60 border border-red-200 dark:border-red-900 transition-colors shrink-0"
                  >
                    Cancel Subscription
                  </button>
                ) : (
                  <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isCancelling}
                      onClick={handleCancelSubscription}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-700 active:scale-95 transition-all"
                    >
                      {isCancelling ? "Cancelling..." : "Yes, Confirm Cancellation"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCancelConfirm(false)}
                      className="px-3 py-2 text-xs font-medium text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                    >
                      Keep Subscription
                    </button>
                  </div>
                )}
              </div>

              {cancelSuccess && (
                <div className="p-3 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Subscription cancelled successfully. You will not be billed again.</span>
                </div>
              )}

              <div className="pt-2 text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center justify-between border-t border-red-200/50 dark:border-red-900/30">
                <span>Looking to permanently close your entire account?</span>
                <button
                  type="button"
                  onClick={() => setActiveTab("settings")}
                  className="font-bold text-red-600 dark:text-red-400 hover:underline"
                >
                  Go to Account Deletion &rarr;
                </button>
              </div>
            </div>
          )}

          {/* Guarantee & Terms Box */}
          <div className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
            <div>
              <strong className="text-neutral-800 dark:text-neutral-200 block">
                7-Day 100% Money-Back Guarantee
              </strong>
              <span>
                If you are not satisfied for any reason, email support@remoteworkdaily.com within 7 days for an immediate refund.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: ACCOUNT & NOTIFICATION SETTINGS                                    */}
      {/* ========================================================================= */}
      {activeTab === "settings" && (
        <div className="space-y-6 animate-in fade-in duration-150">
          {/* Candidate Access & Membership Section in Settings */}
          <div className="p-6 rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  Direct ATS Pass & Plan
                </span>
                <div className="flex items-center gap-2.5 mt-1">
                  <h3 className="text-lg sm:text-xl font-black text-neutral-900 dark:text-white">
                    {hasActiveSubscription ? planNameFormatted : "Free Candidate Preview"}
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                      hasActiveSubscription
                        ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300/40"
                        : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400"
                    }`}
                  >
                    {hasActiveSubscription ? "Active Plan" : "Free Preview (25 Jobs)"}
                  </span>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                  {hasActiveSubscription
                    ? "Direct company ATS links (Greenhouse, Lever, Ashby) and transparent salary insights are unlocked."
                    : "Upgrade to unlock direct company ATS links for all daily remote jobs, verified salaries, and early-bird alerts."}
                </p>
              </div>

              {!hasActiveSubscription ? (
                <button
                  type="button"
                  onClick={openUpgradeModal}
                  className="px-5 py-3 rounded-xl text-xs sm:text-sm font-bold bg-[#FF4742] text-white hover:bg-[#e03a35] shadow-lg shadow-red-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 shrink-0"
                >
                  <Zap className="w-4 h-4" />
                  <span>Upgrade to Direct ATS Pass (From $3.99/week)</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab("subscription")}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 transition-colors"
                  >
                    Manage &amp; Billing
                  </button>
                </div>
              )}
            </div>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-6">
            <div className="p-6 rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm space-y-6">
              <div>
                <h2 className="font-extrabold text-base text-neutral-900 dark:text-white">
                  Account &amp; Preferences
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Manage your saved job categories, notification cadence, and account settings.
                </p>
              </div>

              {/* Account Details */}
              <div className="space-y-3 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                  Primary Account Email
                </label>
                <div className="flex items-center gap-2 max-w-md">
                  <input
                    type="email"
                    disabled
                    value={userEmail || employerEmail || "guest@remoteworkdaily.com"}
                    className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-not-allowed"
                  />
                </div>
                <p className="text-[11px] text-neutral-400">
                  {isConfigured && isSignedIn
                    ? "Managed via Clerk / Verified Email Session."
                    : "Signed in via browser session."}
                </p>
              </div>

              {/* Notification Toggles */}
              <div className="space-y-4 pt-4 border-t border-neutral-100 dark:border-neutral-800">
                <h3 className="font-bold text-xs uppercase tracking-wider text-neutral-400">
                  Email Notifications
                </h3>

                <label className="flex items-start justify-between gap-4 cursor-pointer">
                  <div>
                    <span className="font-bold text-sm text-neutral-900 dark:text-white block">
                      Daily Remote Job Digest
                    </span>
                    <span className="text-xs text-neutral-500 dark:text-neutral-400">
                      Receive a morning digest of verified remote roles with transparent salaries.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={dailyDigest}
                    onChange={(e) => setDailyDigest(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-[#FF4742]"
                  />
                </label>

                <label className="flex items-start justify-between gap-4 cursor-pointer">
                  <div>
                    <span className="font-bold text-sm text-neutral-900 dark:text-white block">
                      Direct ATS Alerts
                    </span>
                    <span className="text-xs text-neutral-500 dark:text-neutral-400">
                      Get alerted within 2 hours when a company posts a matching job directly to Greenhouse or Lever.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={instantAlerts}
                    onChange={(e) => setInstantAlerts(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-[#FF4742]"
                  />
                </label>
              </div>

              {/* Saved Job Category Preferences & 3-Day Curated Digest */}
              <div className="space-y-4 pt-4 border-t border-neutral-100 dark:border-neutral-800">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-extrabold text-sm sm:text-base text-neutral-900 dark:text-white flex items-center gap-2">
                        <Mail className="w-4 h-4 text-[#FF4742]" />
                        <span>Saved Job Categories &amp; 3-Day Curated Digest</span>
                      </h3>
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
                        Every 72 Hours
                      </span>
                    </div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Choose your target categories to personalize your live job feed and automated 3-day email digest.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                        hasActiveSubscription
                          ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300/40"
                          : "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200 border border-amber-300/40"
                      }`}
                    >
                      {hasActiveSubscription ? "Active Pro Subscriber" : "Free Preview Mode"}
                    </span>
                  </div>
                </div>

                {/* Canonical ROLE_CATEGORIES selection chips */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                      Select Your Job Categories ({selectedCategoryIds.length} selected):
                    </label>
                    <Link
                      href={browseCategoriesHref}
                      className="text-xs font-bold text-[#FF4742] hover:underline"
                    >
                      Browse My Categories &rarr;
                    </Link>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {SELECTABLE_CATEGORIES.map((cat) => {
                      const isSelected = selectedCategoryIds.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => toggleCategory(cat.id)}
                          data-category-id={cat.id}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                            isSelected
                              ? "bg-[#FF4742] text-white shadow-sm ring-2 ring-red-500/20"
                              : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700 border border-neutral-200 dark:border-neutral-700"
                          }`}
                        >
                          <span>{cat.icon}</span>
                          <span>{cat.label}</span>
                          {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Cadence and Schedule Info Card */}
                <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block font-medium">Cadence</span>
                    <span className="font-bold text-neutral-900 dark:text-white flex items-center gap-1 mt-0.5">
                      <Clock className="w-3.5 h-3.5 text-blue-500" />
                      Once every 3 days (72h)
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block font-medium">Last Sent</span>
                    <span className="font-bold text-neutral-900 dark:text-white mt-0.5 block">
                      {lastDigestSent ? new Date(lastDigestSent).toLocaleDateString() : "Never sent yet"}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block font-medium">Target Matches</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 mt-0.5">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                      {digestMatchCount > 0 ? `${digestMatchCount} jobs matching now` : "Searching verified catalog..."}
                    </span>
                  </div>
                </div>

                {/* Test send feedback banner */}
                {testDigestStatus && (
                  <div
                    className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                      testDigestStatus.includes("successfully") || testDigestStatus.includes("delivered")
                        ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800"
                        : "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800"
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{testDigestStatus}</span>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {hasActiveSubscription ? (
                    <button
                      type="button"
                      disabled={isSendingTestDigest}
                      onClick={handleSendTestDigest}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 active:scale-95 transition-all flex items-center gap-2 shadow-sm disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isSendingTestDigest ? "Sending Curated Digest..." : "Send Test Digest to My Email Now"}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={openUpgradeModal}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-500 to-[#FF4742] text-white hover:opacity-90 active:scale-95 transition-all flex items-center gap-2 shadow-sm"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Activate Pro Subscription for 3-Day Job Digest</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Onboarding Status */}
              <div className="pt-4 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-neutral-900 dark:text-white block">
                    Candidate Onboarding
                  </span>
                  <span className="text-neutral-500">
                    Status: Completed &amp; Saved (
                    <Link href="/onboarding?retake=true" className="text-blue-600 dark:text-blue-400 hover:underline">
                      Retake onboarding
                    </Link>
                    )
                  </span>
                </div>
                <span className="font-black text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Done</span>
                </span>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#FF4742] text-white hover:bg-[#e03a35] active:scale-95 transition-all shadow-sm cursor-pointer"
                >
                  Save Preferences
                </button>
                <Link
                  href={browseCategoriesHref}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
                >
                  Browse My Categories &rarr;
                </Link>
                {settingsSaved && (
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Preferences saved!</span>
                  </span>
                )}
              </div>
            </div>
          </form>

          {/* Danger Zone: Account Deletion */}
          <div className="p-6 rounded-3xl border border-red-200 dark:border-red-950/70 bg-red-50/20 dark:bg-red-950/20 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <h3 className="font-extrabold text-base text-red-600 dark:text-red-400 flex items-center gap-2">
                  <Trash2 className="w-4 h-4 text-red-500" />
                  <span>Danger Zone: Delete Account</span>
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1 max-w-xl leading-relaxed">
                  Permanently delete your account, candidate alerts, and saved preferences. This action is irreversible.
                </p>
              </div>

              {!hasActiveSubscription && (
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError(null);
                    setDeleteConfirmText("");
                    setShowDeleteModal(true);
                  }}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 bg-red-100/60 dark:bg-red-950/60 hover:bg-red-200/80 dark:hover:bg-red-900/60 border border-red-200 dark:border-red-900 transition-colors shrink-0"
                >
                  Delete Account
                </button>
              )}
            </div>

            {/* Active Subscription Guard */}
            {hasActiveSubscription ? (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                  <div>
                    <h4 className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      Active Subscription Detected ({planNameFormatted})
                    </h4>
                    <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5 leading-relaxed">
                      To prevent unexpected renewal charges, your account cannot be deleted while you have an active paid plan. You can cancel your paid plan below before deleting your account.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isCancelling}
                    onClick={handleCancelPlanFromDelete}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 active:scale-95 text-white transition-all shadow-sm"
                  >
                    {isCancelling ? "Cancelling Plan..." : "Cancel Paid Plan First"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteConfirmText("");
                      setShowDeleteModal(true);
                    }}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 bg-red-100/60 dark:bg-red-950/60 hover:bg-red-200/80 dark:hover:bg-red-900/60 border border-red-200 dark:border-red-900 transition-colors"
                  >
                    {"Cancel Plan & Delete Account"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>No active paid subscriptions. Account is eligible for immediate deletion.</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Account Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-100 dark:bg-red-950/80 text-red-600 dark:text-red-400 flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-lg font-black text-neutral-900 dark:text-white">
                Permanently Delete Account?
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed">
                {hasActiveSubscription
                  ? "You have an active paid plan. Deleting your account will immediately cancel your subscription in Stripe to stop future charges, and erase all your account data."
                  : "All profile details, alerts, and settings associated with this account will be permanently removed. This action cannot be reversed."}
              </p>
            </div>

            {hasActiveSubscription && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Your active Stripe plan ({planNameFormatted}) will be canceled.</span>
              </div>
            )}

            {deleteError && (
              <div className="p-3 rounded-xl bg-red-100 dark:bg-red-950/80 border border-red-300 dark:border-red-800 text-xs text-red-800 dark:text-red-200 flex items-center gap-2">
                <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            {deleteSuccess ? (
              <div className="p-4 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>Account deleted successfully. Signing out and redirecting...</span>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 block">
                    Type <strong className="text-red-600 font-mono">DELETE</strong> to confirm:
                  </label>
                  <input
                    type="text"
                    placeholder="DELETE"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-none focus:border-red-500 font-mono"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => setShowDeleteModal(false)}
                    className="px-4 py-2 text-xs font-bold rounded-xl text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting || deleteConfirmText.trim().toUpperCase() !== "DELETE"}
                    onClick={() => handleExecuteDeleteAccount(hasActiveSubscription)}
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
                  >
                    {isDeleting
                      ? "Deleting Account..."
                      : hasActiveSubscription
                      ? "Cancel Plan & Delete"
                      : "Confirm Delete"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
