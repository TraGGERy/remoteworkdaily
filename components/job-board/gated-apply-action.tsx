"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { SignInButton } from "@clerk/nextjs";
import { useSubscription } from "@/components/auth/subscription-context";
import { useAppAuth } from "@/components/auth/auth-provider";
import { getTrackedJob, recordJobApplication } from "@/lib/candidate-tracker";
import { useHydratedUnmaskedJob } from "./company-name-gate";
import { ExternalLink, Lock, Sparkles, CheckCircle2, UserCheck, Zap } from "lucide-react";

interface GatedApplyActionProps {
  jobId: string;
  jobSlug?: string;
  jobTitle: string;
  company: string;
  location?: string;
  salaryText?: string;
  applyUrl: string;
  variant?: "header" | "floating" | "inline";
  isEarlyAccess?: boolean;
  isTask?: boolean;
  payoutType?: "fixed" | "hourly" | "bounty" | "per_item";
  payoutReward?: string;
  onApplySuccess?: () => void;
}

export function GatedApplyAction({
  jobId,
  jobSlug,
  jobTitle,
  company,
  location,
  salaryText,
  applyUrl,
  variant = "inline",
  isEarlyAccess = false,
  isTask = false,
  payoutType,
  onApplySuccess,
}: GatedApplyActionProps) {
  const { isConfigured } = useAppAuth();
  const { isSignedIn, hasActiveSubscription, openUpgradeModal } = useSubscription();
  const [hasApplied, setHasApplied] = useState(false);

  const isInputMasked =
    !applyUrl || applyUrl === "#unlock-company" || !company || company === "Hidden Company";
  const hydratedJob = useHydratedUnmaskedJob({
    jobId,
    isMasked: isInputMasked,
    hasActiveSubscription,
  });

  const resolvedCompany =
    hasActiveSubscription && hydratedJob?.company ? hydratedJob.company : company;
  const resolvedApplyUrl =
    hasActiveSubscription && hydratedJob?.applyUrl ? hydratedJob.applyUrl : applyUrl;
  const isApplyUrlReady = Boolean(resolvedApplyUrl && resolvedApplyUrl !== "#unlock-company");
  const displayCompany =
    resolvedCompany && resolvedCompany !== "Hidden Company" ? resolvedCompany : "Verified Employer";

  useEffect(() => {
    const tracked = getTrackedJob(jobId);
    if (tracked && tracked.status !== "saved") {
      setHasApplied(true);
    }
  }, [jobId]);

  const taskActionText = isTask ? (payoutType === "bounty" ? "Claim Bounty" : "Start Task") : "Apply directly";

  const handleApplyClick = () => {
    if (!hasActiveSubscription || !isApplyUrlReady) return;
    setHasApplied(true);
    recordJobApplication({
      jobId,
      slug: jobSlug,
      title: jobTitle,
      company: displayCompany,
      location,
      salaryText,
      applyUrl: resolvedApplyUrl,
    });
    fetch(`/api/jobs/${jobId}/apply`, { method: "POST" }).catch(() => {});
    if (onApplySuccess) onApplySuccess();
  };

  // 1. STATE: Active Subscriber (UNLOCKED!)
  if (hasActiveSubscription) {
    if (!isApplyUrlReady) {
      return (
        <button
          type="button"
          onClick={openUpgradeModal}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-black bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 opacity-80"
        >
          <span>Loading Direct Apply Link...</span>
        </button>
      );
    }

    if (variant === "header") {
      return (
        <a
          href={resolvedApplyUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleApplyClick}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-black bg-[#FF4742] hover:bg-[#e03a35] text-white shadow-lg shadow-red-500/25 active:scale-95 transition-all"
        >
          <span>{hasApplied ? (isTask ? "Open Task Portal" : "Open Application Portal") : taskActionText}</span>
          <ExternalLink className="w-4 h-4" />
        </a>
      );
    }

    if (variant === "floating") {
      return (
        <a
          href={resolvedApplyUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleApplyClick}
          className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-extrabold bg-[#FF4742] hover:bg-[#e03a35] text-white shadow-lg shadow-red-500/30 transition-transform active:scale-95"
        >
          <span>{taskActionText}</span>
          <ExternalLink className="w-4 h-4" />
        </a>
      );
    }

    // Inline variant (bottom of description)
    return (
      <div className="w-full p-6 rounded-2xl border border-emerald-300/80 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/20 text-center space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
          <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Pro Pass Active — Unlimited Direct Access</span>
        </div>
        <h4 className="text-lg font-black text-neutral-900 dark:text-white">
          {isTask
            ? payoutType === "bounty"
              ? "Direct Code Bounty Brief Unlocked"
              : "Direct Task Instructions Unlocked"
            : `Apply Straight on ${displayCompany}'s Official Portal`}
        </h4>
        <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-md mx-auto">
          Zero middlemen, zero recruiter spam. This link takes you directly to {displayCompany}&apos;s verified hiring form.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <a
            href={resolvedApplyUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleApplyClick}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 sm:px-8 py-3.5 rounded-xl text-sm sm:text-base font-black bg-[#FF4742] hover:bg-[#e03a35] text-white shadow-xl shadow-red-500/25 active:scale-95 transition-all text-center"
          >
            <span>{isTask ? `${taskActionText} on ${displayCompany}` : `Apply now on ${displayCompany}`}</span>
            <ExternalLink className="w-5 h-5 shrink-0" />
          </a>
        </div>
      </div>
    );
  }

  // 2. STATE: LOCKED (Unauthenticated or Signed-In Without Active Paid Plan)
  const unlockLabel = isEarlyAccess
    ? "Unlock Company & Early Access (From $3.99/wk)"
    : isTask
    ? "Unlock Company & Instant Task (From $3.99/wk)"
    : "Unlock Company & Apply (From $3.99/wk)";

  if (variant === "header") {
    return (
      <button
        type="button"
        onClick={openUpgradeModal}
        data-ml-goal="pricing_cta"
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-black bg-gradient-to-r from-amber-500 to-[#FF4742] hover:opacity-95 text-white shadow-lg shadow-amber-500/25 active:scale-95 transition-all cursor-pointer"
      >
        <Lock className="w-4 h-4" />
        <span>{unlockLabel}</span>
      </button>
    );
  }

  if (variant === "floating") {
    return (
      <button
        type="button"
        onClick={openUpgradeModal}
        data-ml-goal="pricing_cta"
        className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-extrabold bg-gradient-to-r from-amber-500 to-[#FF4742] hover:opacity-95 text-white shadow-lg shadow-amber-500/30 transition-transform active:scale-95 cursor-pointer"
      >
        <Lock className="w-4 h-4" />
        <span>{unlockLabel}</span>
      </button>
    );
  }

  // Inline locked upgrade card
  return (
    <div className="w-full p-6 sm:p-8 rounded-2xl border border-amber-300/80 dark:border-amber-800/80 bg-gradient-to-b from-amber-50/70 to-white dark:from-neutral-900 dark:to-neutral-900 shadow-xl text-center space-y-4">
      <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
        <Lock className="w-6 h-6" />
      </div>
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300/50 mb-2">
          <Sparkles className="w-3.5 h-3.5" />
          <span>
            {isEarlyAccess
              ? "Early Access Window (Posted < 6h ago)"
              : isTask
              ? "Verified Instant Payout Task"
              : "Company Name & Direct ATS Portal Locked"}
          </span>
        </div>
        <h3 className="text-xl font-black text-neutral-900 dark:text-white">
          {isEarlyAccess
            ? "Reveal Company & Apply Before 500+ Candidates Flood LinkedIn"
            : isTask
            ? "Unlock Company, Task Brief & Instant Payout Details"
            : "Unlock Verified Company Name & Direct ATS Apply"}
        </h3>
        <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 max-w-md mx-auto mt-1.5">
          {isEarlyAccess
            ? "This role just went live on the company's private ATS board. Upgrade to reveal the employer name, direct apply link, and HR contacts."
            : "Upgrade from $3.99/week (cancel anytime) or $29.99 one-time lifetime to reveal all company names, direct ATS portals, and verified HR emails."}
        </p>
      </div>

      <div className="pt-2 flex flex-col items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={openUpgradeModal}
          data-ml-goal="pricing_cta"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-3.5 rounded-xl text-sm font-black bg-[#FF4742] hover:bg-[#e03a35] text-white shadow-xl shadow-red-500/25 active:scale-95 transition-all text-center cursor-pointer"
        >
          <Zap className="w-4 h-4 fill-current shrink-0" />
          <span>Unlock Company &amp; Direct Apply — From $3.99/week</span>
        </button>

        {!isSignedIn && (
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-neutral-500 dark:text-neutral-400">
            <Link
              href="/onboarding"
              className="font-bold text-[#FF4742] hover:underline"
            >
              Get Matched &amp; Sign Up &rarr;
            </Link>
            <span>•</span>
            <span>
              Already have a pass?{" "}
              {isConfigured ? (
                <SignInButton mode="modal">
                  <button type="button" className="font-bold text-neutral-800 dark:text-neutral-200 hover:text-[#FF4742] underline">
                    Sign in
                  </button>
                </SignInButton>
              ) : (
                <Link href="/sign-in" className="font-bold text-neutral-800 dark:text-neutral-200 hover:text-[#FF4742] underline">
                  Sign in
                </Link>
              )}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-neutral-500 dark:text-neutral-400 font-medium pt-1">
        <span className="flex items-center gap-1">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span>Cancel Subscriptions Anytime</span>
        </span>
        <span className="flex items-center gap-1">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span>7-Day 100% Refund Guarantee</span>
        </span>
      </div>
    </div>
  );
}
