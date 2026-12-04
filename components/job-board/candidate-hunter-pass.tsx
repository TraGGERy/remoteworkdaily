"use client";

import React, { useState, useEffect } from "react";
import { Zap, ArrowRight, X, ShieldCheck } from "lucide-react";
import { useSubscription } from "@/components/auth/subscription-context";

/**
 * Slim, high-craft candidate value bar.
 * Keeps job listings visible above the fold while surfacing the low-friction $2.99 one-time pass.
 */
export function CandidateHunterPass() {
  const { openUpgradeModal, hasActiveSubscription } = useSubscription();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    const isDismissed = sessionStorage.getItem("remotework_hunter_banner_dismissed");
    if (!isDismissed) {
      setTimeout(() => setDismissed(false), 0);
    }
  }, []);

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDismissed(true);
    sessionStorage.setItem("remotework_hunter_banner_dismissed", "true");
  };

  if (hasActiveSubscription || dismissed) return null;

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 mb-2">
      <div
        onClick={openUpgradeModal}
        className="group relative cursor-pointer rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-950 dark:bg-neutral-900 text-white px-4 py-3 pr-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm hover:border-[#FF4742]/60 transition-all"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#FF4742]/15 text-[#FF4742] flex items-center justify-center shrink-0">
            <Zap className="w-4 h-4 fill-current" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-white leading-snug">
              Try 3 direct company applies free today — or unlock <span className="text-amber-300">6-hour early access + HR emails</span>
            </p>
            <p className="text-[11px] text-neutral-400 flex items-center gap-1.5 mt-0.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>$2.99 one-time 7-day pass · Zero auto-renewal · 7-day 1-click refund</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openUpgradeModal();
          }}
          data-ml-goal="pricing_cta"
          data-ml-goal-location="hunter_pass_banner"
          className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-[#FF4742] hover:bg-[#e03a35] text-white transition-all active:scale-95"
        >
          <span>7-Day Pass ($2.99)</span>
          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
        </button>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss banner"
          className="absolute top-1/2 -translate-y-1/2 right-2.5 w-7 h-7 flex items-center justify-center text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
