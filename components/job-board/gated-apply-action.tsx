"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { SignInButton } from "@clerk/nextjs";
import { useSubscription } from "@/components/auth/subscription-context";
import { useAppAuth } from "@/components/auth/auth-provider";
import { getTrackedJob, recordJobApplication } from "@/lib/candidate-tracker";
import { ExternalLink, Lock, Sparkles, CheckCircle2, UserCheck, Zap } from "lucide-react";

const DAILY_FREE_APPLY_LIMIT = 3;

function getTodayFreeApplyKey(): string {
  const today = new Date().toISOString().slice(0, 10);
  return `rwd_free_applies_${today}`;
}

function getFreeAppliedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(getTodayFreeApplyKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function recordFreeApplyId(jobId: string): string[] {
  if (typeof window === "undefined") return [];
  const current = getFreeAppliedIds();
  if (!current.includes(jobId)) {
    const updated = [...current, jobId];
    try {
      localStorage.setItem(getTodayFreeApplyKey(), JSON.stringify(updated));
    } catch {}
    return updated;
  }
  return current;
}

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
  const [freeAppliedIds, setFreeAppliedIds] = useState<string[]>([]);

  useEffect(() => {
    setFreeAppliedIds(getFreeAppliedIds());
    const tracked = getTrackedJob(jobId);
    if (tracked && tracked.status !== "saved") {
      setHasApplied(true);
    }
  }, [jobId]);

  const taskActionText = isTask ? (payoutType === "bounty" ? "Claim Bounty" : "Start Task") : "Apply directly";

  // Freemium value proof:
  // Visitors get 3 FREE direct company ATS applies per day on standard (>6h) roles so they can experience
  // real direct career portal links before paying. Early Access (<6h) roles and instant tasks require Pro / $2.99 Pass.
  const alreadyUnlockedFree = freeAppliedIds.includes(jobId);
  const freeAppliesRemaining = Math.max(0, DAILY_FREE_APPLY_LIMIT - freeAppliedIds.length);
  const canApplyFree = !hasActiveSubscription && !isEarlyAccess && !isTask && (alreadyUnlockedFree || freeAppliesRemaining > 0);

  const handleApplyClick = () => {
    setHasApplied(true);
    recordJobApplication({
      jobId,
      slug: jobSlug,
      title: jobTitle,
      company,
      location,
      salaryText,
      applyUrl,
    });
    if (!hasActiveSubscription && !isEarlyAccess && !isTask) {
      const updated = recordFreeApplyId(jobId);
      setFreeAppliedIds(updated);
    }
    fetch(`/api/jobs/${jobId}/apply`, { method: "POST" }).catch(() => {});
    if (onApplySuccess) onApplySuccess();
  };

  // 1. STATE: Active Subscriber OR Free Daily Direct Apply Available (UNLOCKED!)
  if (hasActiveSubscription || canApplyFree) {
    if (variant === "header") {
      return (
        <a
          href={applyUrl}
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
          href={applyUrl}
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
          <span>
            {hasActiveSubscription
              ? "Pro Pass Active — Unlimited Direct Access"
              : `${freeAppliesRemaining} of ${DAILY_FREE_APPLY_LIMIT} Free Direct Applies Remaining Today`}
          </span>
        </div>
        <h4 className="text-lg font-black text-neutral-900 dark:text-white">
          {isTask
            ? payoutType === "bounty"
              ? "Direct Code Bounty Brief Unlocked"
              : "Direct Task Instructions Unlocked"
            : `Apply Straight on ${company}'s Official Portal`}
        </h4>
        <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-md mx-auto">
          Zero middlemen, zero recruiter spam. This link takes you directly to {company}&apos;s verified hiring form.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <a
            href={applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleApplyClick}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 sm:px-8 py-3.5 rounded-xl text-sm sm:text-base font-black bg-[#FF4742] hover:bg-[#e03a35] text-white shadow-xl shadow-red-500/25 active:scale-95 transition-all text-center"
          >
            <span>{isTask ? `${taskActionText} on ${company}` : `Apply now on ${company}`}</span>
            <ExternalLink className="w-5 h-5 shrink-0" />
          </a>
        </div>
        {!hasActiveSubscription && (
          <div className="pt-2 border-t border-emerald-200/70 dark:border-emerald-900/50 flex flex-wrap items-center justify-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
            <span>Want 6-hour early access + verified HR emails?</span>
            <button
              type="button"
              onClick={openUpgradeModal}
              data-ml-goal="pricing_cta"
              className="font-extrabold text-[#FF4742] hover:underline"
            >
              Get 7-Day Pass for $2.99 (no auto-renew) →
            </button>
          </div>
        )}
      </div>
    );
  }

  // 2. STATE: LOCKED (Early Access <6h, Task/Bounty, or Free Daily Limit Reached)
  // Direct 1-click upgrade modal (never blocks mobile/FB in-app browsers behind a Clerk OAuth wall!)
  const unlockLabel = isEarlyAccess
    ? "Unlock Early Access ($2.99)"
    : isTask
    ? "Unlock Instant Task ($2.99)"
    : "Unlock Unlimited Applies ($2.99)";

  if (variant === "header") {
    return (
      <button
        type="button"
        onClick={openUpgradeModal}
        data-ml-goal="pricing_cta"
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-black bg-gradient-to-r from-amber-500 to-[#FF4742] hover:opacity-95 text-white shadow-lg shadow-amber-500/25 active:scale-95 transition-all"
      >
        <Zap className="w-4 h-4 fill-current" />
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
        className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-extrabold bg-gradient-to-r from-amber-500 to-[#FF4742] hover:opacity-95 text-white shadow-lg shadow-amber-500/30 transition-transform active:scale-95"
      >
        <Zap className="w-4 h-4 fill-current" />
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
              : "Daily Free Apply Limit Reached (3/3 Used)"}
          </span>
        </div>
        <h3 className="text-xl font-black text-neutral-900 dark:text-white">
          {isEarlyAccess
            ? "Apply Before 500+ Candidates Flood LinkedIn"
            : isTask
            ? "Unlock Direct Task Brief & Instant Payout Details"
            : `Unlock Unlimited Direct Applies to ${company} & More`}
        </h3>
        <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 max-w-md mx-auto mt-1.5">
          {isEarlyAccess
            ? "This role just went live on the company's private ATS board. Unlock it now while applicant count is still under 15—plus get direct HR emails & AI resume tailoring."
            : "Try full access for 7 days for just $2.99 one-time—no subscription trap, no auto-renewal, instant Apple Pay / Google Pay / card unlock."}
        </p>
      </div>

      <div className="pt-2 flex flex-col items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={openUpgradeModal}
          data-ml-goal="pricing_cta"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-3.5 rounded-xl text-sm font-black bg-[#FF4742] hover:bg-[#e03a35] text-white shadow-xl shadow-red-500/25 active:scale-95 transition-all text-center"
        >
          <Zap className="w-4 h-4 fill-current shrink-0" />
          <span>Get 7-Day Full Access — $2.99 One-Time</span>
        </button>

        {!isSignedIn && (
          <div className="text-xs text-neutral-500 dark:text-neutral-400">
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
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-neutral-500 dark:text-neutral-400 font-medium pt-1">
        <span className="flex items-center gap-1">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span>No Auto-Renewal on $2.99 Pass</span>
        </span>
        <span className="flex items-center gap-1">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span>7-Day 100% Refund Guarantee</span>
        </span>
      </div>
    </div>
  );
}
