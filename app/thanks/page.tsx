"use client";

import React, { useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, ArrowRight, Sparkles, ShieldCheck, Briefcase } from "lucide-react";
import { useSubscription } from "@/components/auth/subscription-context";
import { CANDIDATE_PRICING, CandidatePlanId, JOB_POSTING_PRICING } from "@/lib/constants";

function ThanksContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const plan = searchParams.get("plan");
  const isSubscription = searchParams.get("subscription") === "success";
  const isEmployer = searchParams.get("posted") === "true";
  const { simulateSubscription, refreshSubscription } = useSubscription();

  useEffect(() => {
    const hasStripeSessionId = Boolean(sessionId && /^cs_[a-zA-Z0-9_]+$/.test(sessionId));

    // 1. Only activate optimistic local pro state when returning from a Stripe Checkout session (session_id=cs_...)
    // Otherwise rely strictly on server-confirmed refreshSubscription() to prevent URL query bypasses.
    if (isSubscription || plan) {
      if (hasStripeSessionId) {
        if (typeof window !== "undefined") {
          localStorage.setItem("remotework_active_subscription", "true");
          localStorage.setItem("rwd_onboarding_completed", "true");
        }
        simulateSubscription(true, plan || "pro_monthly");
      }
      refreshSubscription?.();
    }

    // 2. Track conversion event in Minilytics with monetary attribution payload
    if (typeof window !== "undefined" && window.minilytics) {
      const resolvedPlan = plan || (isEmployer ? "job_post" : undefined);
      const amountParam = searchParams.get("amount");
      let resolvedAmount: number | undefined = amountParam ? parseFloat(amountParam) : undefined;

      if (resolvedAmount === undefined || isNaN(resolvedAmount)) {
        if (isEmployer) {
          resolvedAmount = JOB_POSTING_PRICING.basePrice;
        } else if (plan && CANDIDATE_PRICING.plans[plan as CandidatePlanId]) {
          resolvedAmount = CANDIDATE_PRICING.plans[plan as CandidatePlanId].price;
        } else if (isSubscription) {
          resolvedAmount = CANDIDATE_PRICING.plans.pro_monthly.price;
        }
      }

      const resolvedCurrency = searchParams.get("currency") || "USD";

      const payload: { amount?: number; currency?: string; plan?: string } = {};
      if (resolvedAmount !== undefined && !isNaN(resolvedAmount)) {
        payload.amount = resolvedAmount;
        payload.currency = resolvedCurrency;
      }
      if (resolvedPlan) {
        payload.plan = resolvedPlan;
      }

      window.minilytics("goal", "purchase_completed", Object.keys(payload).length > 0 ? payload : undefined);
    }

    // 3. Auto-redirect paid candidates straight to the Jobs board on both mobile and desktop
    if (!isEmployer) {
      const timer = setTimeout(() => {
        router.push("/#jobs-board");
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [sessionId, plan, isSubscription, isEmployer, simulateSubscription, refreshSubscription, searchParams, router]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center items-center px-4 py-16">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-8 text-center">
        <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/60 rounded-full flex items-center justify-center mx-auto mb-6 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="w-10 h-10" />
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-3">
          {isEmployer ? "Job Listing Published!" : "You're All Set!"}
        </h1>

        <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base mb-6 leading-relaxed">
          {isEmployer
            ? "Your verified remote role is now live on Remote Work Daily and distributed to thousands of active remote candidates."
            : "Your Candidate Pro pass is active. You now have full early access, direct ATS employer links, and verified hiring manager contacts."}
        </p>

        {/* Feature Highlights */}
        <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-4 mb-6 text-left border border-slate-100 dark:border-slate-800 space-y-2.5">
          {isEmployer ? (
            <>
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                <Briefcase className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>30-Day active syndication across all hub channels</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Verified Direct ATS application redirect enabled</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                <span>🔥 6-Hour early access to newly discovered roles</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Direct company career portals unlocked (bypass recruiters)</span>
              </div>
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                <span>Verified HR contact emails and tailored outreach templates</span>
              </div>
            </>
          )}
        </div>

        {/* Primary Call to Action */}
        <div className="space-y-3">
          <Link
            href="/#jobs-board"
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-sm transition-all shadow-md active:scale-[0.98]"
          >
            <span>{isEmployer ? "View on Job Board" : "Explore Verified Remote Jobs"}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          {!isEmployer && (
            <p className="text-xs text-slate-400">
              Redirecting you to the job board...
            </p>
          )}

          {!isEmployer && (
            <Link
              href="/dashboard"
              className="w-full inline-flex items-center justify-center px-6 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
            >
              Go to Candidate Dashboard
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ThanksPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
          <div className="animate-pulse text-sm text-slate-500 font-medium">Loading confirmation...</div>
        </div>
      }
    >
      <ThanksContent />
    </Suspense>
  );
}
