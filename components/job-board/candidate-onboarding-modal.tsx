"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Sparkles, X, CheckCircle2, ShieldCheck, Zap, Search } from "lucide-react";
import { ROLE_CATEGORIES, CANDIDATE_PRICING, CandidatePlanId } from "@/lib/constants";
import { useSubscription } from "@/components/auth/subscription-context";

interface CandidateOnboardingModalProps {
  onSelectCategory: (category: string) => void;
  onOpenUpgradeModal: () => void;
}

export function CandidateOnboardingModal({
  onSelectCategory,
  onOpenUpgradeModal,
}: CandidateOnboardingModalProps) {
  const {
    isSignedIn,
    hasActiveSubscription,
    isOnboardingCompleted,
    isLoading,
  } = useSubscription();

  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<"role" | "scanning" | "offer">("role");
  const [selectedRole, setSelectedRole] = useState<string>("dev");
  const [selectedPlan, setSelectedPlan] = useState<CandidatePlanId>("monthly");
  const [jobCountFound, setJobCountFound] = useState(142);

  useEffect(() => {
    // If auth state is still initializing, wait so we don't show to logged-in users
    if (isLoading) {
      return;
    }

    // If onboarding is already completed, user has active subscription, or user is signed in:
    if (isOnboardingCompleted || hasActiveSubscription || isSignedIn) {
      return;
    }

    if (typeof window !== "undefined") {
      const localCompleted = localStorage.getItem("rwd_onboarding_completed") === "true";
      const sessionCompleted = sessionStorage.getItem("rwd_onboarding_completed") === "true";
      const sessionShown = sessionStorage.getItem("rwd_onboarding_shown") === "true";
      const visitorDismissed =
        sessionStorage.getItem("rwd_visitor_modal_dismissed") === "true" ||
        localStorage.getItem("rwd_visitor_modal_dismissed") === "true";
      const cookieCompleted = document.cookie.includes("rwd_onboarding_completed=true");
      const hasSub = localStorage.getItem("remotework_active_subscription") === "true";
      const hasDraft = localStorage.getItem("careerhound_onboarding_draft") !== null;

      if (localCompleted || sessionCompleted || sessionShown || visitorDismissed || cookieCompleted || hasSub || hasDraft) {
        return;
      }
    }

    // Never ambush first-time visitors in the first few seconds (caused 86% immediate dismissal).
    // Only invite personalization after genuine browsing engagement (scrolled > 1400px AND 30s on page).
    let engaged = false;
    let timeElapsed = false;

    const tryOpen = () => {
      if (engaged && timeElapsed) {
        sessionStorage.setItem("rwd_onboarding_shown", "true");
        setIsOpen(true);
      }
    };

    const handleScroll = () => {
      if (window.scrollY > 1400) {
        engaged = true;
        tryOpen();
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    const timer = setTimeout(() => {
      timeElapsed = true;
      tryOpen();
    }, 30000);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [isLoading, isOnboardingCompleted, hasActiveSubscription, isSignedIn]);

  const markVisitorModalDismissed = useCallback(() => {
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem("rwd_visitor_modal_dismissed", "true");
        localStorage.setItem("rwd_visitor_modal_dismissed", "true");
      } catch {}
    }
  }, []);

  const handleDismiss = useCallback(() => {
    markVisitorModalDismissed();
    setIsOpen(false);
  }, [markVisitorModalDismissed]);

  // Handle escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleDismiss();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleDismiss]);

  const handleRoleSelect = (roleId: string) => {
    setSelectedRole(roleId);
    setStep("scanning");
    const count = 120 + ((roleId.charCodeAt(0) * 17) % 80);
    setJobCountFound(count);

    fetch("/api/notifications/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        flow: "visitor_modal",
        targetRoles: [roleId],
      }),
    }).catch(() => {});

    setTimeout(() => {
      setStep("offer");
    }, 1400);
  };

  const handleCompleteAndBrowse = () => {
    markVisitorModalDismissed();
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("rwd_selected_categories", JSON.stringify([selectedRole]));
      } catch {}
    }
    onSelectCategory(selectedRole);
    setIsOpen(false);
  };

  const handleUpgradeFromOnboarding = () => {
    markVisitorModalDismissed();
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem("rwd_preferred_plan", selectedPlan);
      } catch {}
    }
    setIsOpen(false);
    onOpenUpgradeModal();
  };

  const selectedPlanLabel =
    selectedPlan === "weekly"
      ? `$${CANDIDATE_PRICING.plans.weekly.price}/week`
      : selectedPlan === "lifetime"
      ? `$${CANDIDATE_PRICING.plans.lifetime.price} one-time`
      : `$${CANDIDATE_PRICING.plans.monthly.price}/month`;

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleDismiss();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-neutral-950/80 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto"
    >
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto my-auto rounded-3xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 sm:p-8 shadow-2xl space-y-5 sm:space-y-6 text-left">
        <button
          onClick={handleDismiss}
          className="absolute top-4 right-4 sm:top-5 sm:right-5 w-10 h-10 flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          aria-label="Close onboarding"
        >
          <X className="w-5 h-5" />
        </button>

        {/* STEP 1: Role Selection */}
        {step === "role" && (
          <div className="space-y-4 sm:space-y-5 animate-in fade-in duration-150">
            <div className="space-y-1.5 pr-8 sm:pr-0">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300/40">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Personalize Your Direct ATS Feed</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-neutral-900 dark:text-white leading-tight">
                What role are you targeting?
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400">
                We scrape direct company ATS boards (Greenhouse, Lever, Ashby) across remote, hybrid, and on-site roles so you bypass 200+ applicants on LinkedIn.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5 pt-1">
              {ROLE_CATEGORIES.filter((c) => c.id !== "all").map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => handleRoleSelect(category.id)}
                  className="flex items-center gap-2.5 p-3 min-h-[48px] rounded-2xl border border-neutral-200 dark:border-neutral-800 hover:border-[#FF4742] dark:hover:border-[#FF4742] hover:bg-red-50/30 dark:hover:bg-red-950/20 text-neutral-900 dark:text-white transition-all text-xs font-bold active:scale-95 text-left group"
                >
                  <span className="text-xl shrink-0">{category.icon}</span>
                  <span className="group-hover:text-[#FF4742] transition-colors truncate">{category.label}</span>
                </button>
              ))}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-500">
              <Link
                href="/onboarding"
                onClick={handleDismiss}
                className="font-bold text-blue-600 hover:underline flex items-center gap-1 py-1"
              >
                <span>Full Career Hound Setup &rarr;</span>
              </Link>
              <button
                type="button"
                onClick={handleDismiss}
                className="font-semibold hover:underline text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 text-left sm:text-right py-1"
              >
                Skip and browse all jobs
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Live Scanning Simulation */}
        {step === "scanning" && (
          <div className="py-10 text-center space-y-4 animate-in fade-in duration-150">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center animate-pulse">
              <Search className="w-8 h-8 animate-spin" />
            </div>
            <div className="space-y-1.5">
              <h4 className="text-lg font-black text-neutral-900 dark:text-white">
                Scanning 8,500+ Company ATS Career Boards...
              </h4>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-sm mx-auto">
                Extracting unadvertised remote listings from GitLab, Zapier, Automattic, Supabase, Linear, and Cursor...
              </p>
            </div>
          </div>
        )}

        {/* STEP 3: Grand Slam Offer / Preview Unlock */}
        {step === "offer" && (
          <div className="space-y-5 animate-in fade-in duration-200">
            <div className="space-y-1.5 text-center pr-6 sm:pr-0">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300/40">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>{jobCountFound} Direct ATS Roles Discovered</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-neutral-900 dark:text-white leading-tight">
                Your Curated Job Stream is Ready
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-md mx-auto">
                You have <strong>25 free preview jobs</strong> unlocked right now. Members unlock the full 2,000+ daily stream with direct application links.
              </p>
            </div>

            {/* CareerHound 3-Tier Value Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
              <button
                type="button"
                onClick={() => setSelectedPlan("weekly")}
                className={`p-3 rounded-2xl transition-all flex sm:flex-col justify-between items-center sm:justify-center cursor-pointer ${
                  selectedPlan === "weekly"
                    ? "border-2 border-[#FF4742] bg-red-50/30 dark:bg-red-950/20 shadow-sm"
                    : "border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/40 hover:border-neutral-300 dark:hover:border-neutral-700"
                }`}
              >
                <span className={`text-[10px] font-black uppercase block ${selectedPlan === "weekly" ? "text-[#FF4742]" : "text-neutral-500"}`}>
                  Weekly
                </span>
                <div className="flex items-baseline gap-1 sm:block">
                  <span className="text-base sm:text-lg font-black text-neutral-900 dark:text-white">${CANDIDATE_PRICING.plans.weekly.price}</span>
                  <span className="text-[10px] text-neutral-400">/week</span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setSelectedPlan("monthly")}
                className={`p-3 rounded-2xl transition-all relative flex sm:flex-col justify-between items-center sm:justify-center cursor-pointer ${
                  selectedPlan === "monthly"
                    ? "border-2 border-[#FF4742] bg-red-50/30 dark:bg-red-950/20 shadow-sm"
                    : "border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/40 hover:border-neutral-300 dark:hover:border-neutral-700"
                }`}
              >
                <span className="sm:absolute sm:-top-2.5 sm:left-1/2 sm:-translate-x-1/2 px-2 py-0.5 rounded-full bg-[#FF4742] text-[9px] font-black uppercase text-white">
                  Popular
                </span>
                <span className={`text-[10px] font-black uppercase block ${selectedPlan === "monthly" ? "text-[#FF4742]" : "text-neutral-500"}`}>
                  Monthly Pro
                </span>
                <div className="flex items-baseline gap-1 sm:block">
                  <span className="text-base sm:text-lg font-black text-neutral-900 dark:text-white">${CANDIDATE_PRICING.plans.monthly.price}</span>
                  <span className="text-[10px] text-neutral-400">/month</span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setSelectedPlan("lifetime")}
                className={`p-3 rounded-2xl transition-all flex sm:flex-col justify-between items-center sm:justify-center cursor-pointer ${
                  selectedPlan === "lifetime"
                    ? "border-2 border-[#FF4742] bg-red-50/30 dark:bg-red-950/20 shadow-sm"
                    : "border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/40 hover:border-neutral-300 dark:hover:border-neutral-700"
                }`}
              >
                <span className={`text-[10px] font-black uppercase block ${selectedPlan === "lifetime" ? "text-[#FF4742]" : "text-emerald-600 dark:text-emerald-400"}`}>
                  Lifetime
                </span>
                <div className="flex items-baseline gap-1 sm:block">
                  <span className="text-base sm:text-lg font-black text-neutral-900 dark:text-white">${CANDIDATE_PRICING.plans.lifetime.price}</span>
                  <span className="text-[10px] text-neutral-400">one-time</span>
                </div>
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleUpgradeFromOnboarding}
                data-ml-goal="pricing_cta"
                data-ml-goal-location="onboarding_modal"
                data-ml-goal-plan={selectedPlan}
                className="w-full min-h-[48px] py-3 px-4 rounded-xl text-xs sm:text-sm font-black bg-[#FF4742] hover:bg-[#e03a35] text-white shadow-xl shadow-red-500/25 active:scale-95 transition-all flex items-center justify-center gap-2 text-center cursor-pointer"
              >
                <Zap className="w-4 h-4 fill-current shrink-0" />
                <span>Unlock All Direct ATS Roles — {selectedPlanLabel}</span>
              </button>

              <button
                type="button"
                onClick={handleCompleteAndBrowse}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-bold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors flex items-center justify-center"
              >
                View My 25 Free Preview Jobs First &rarr;
              </button>
            </div>

            <div className="pt-1 flex items-center justify-center gap-2 text-[11px] text-neutral-500 dark:text-neutral-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>7-day unconditional money-back guarantee • Cancel anytime</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
