"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "../theme/theme-toggle";
import { AuthButtons } from "../auth/auth-buttons";
import { useSubscription } from "../auth/subscription-context";
import { Menu, X, Lock, Sparkles } from "lucide-react";
import { BrandIcon } from "./brand-icon";

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isSignedIn, isOnboardingCompleted, hasActiveSubscription, openUpgradeModal } =
    useSubscription();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-neutral-950/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center justify-between h-16 min-w-0">
        {/* Left: Brand Logo */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group min-w-0">
            <div className="group-hover:scale-105 transition-transform shrink-0">
              <BrandIcon size={36} className="w-8 h-8 sm:w-10 sm:h-10" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-extrabold text-base sm:text-xl tracking-tight text-neutral-900 dark:text-white flex items-center gap-1.5 truncate">
                Remote Work <span className="text-[#FF4742]">Daily</span>
              </span>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium hidden sm:inline">
                Find jobs posted on company websites • Updated daily
              </span>
            </div>
          </Link>
        </div>

        {/* Center/Desktop navigation shortcuts */}
        <nav className="hidden lg:flex items-center gap-5 text-sm font-semibold text-neutral-600 dark:text-neutral-300">
          <Link
            href="/"
            className="hover:text-[#FF4742] transition-colors"
          >
            Browse Jobs
          </Link>
          <Link
            href="/remote-dev-jobs"
            className="hover:text-[#FF4742] transition-colors"
          >
            Engineering
          </Link>
          <Link
            href="/remote-design-jobs"
            className="hover:text-[#FF4742] transition-colors"
          >
            Design
          </Link>
          <Link
            href="/remote-marketing-jobs"
            className="hover:text-[#FF4742] transition-colors"
          >
            Marketing
          </Link>
          <Link
            href="/dashboard"
            className="hover:text-[#FF4742] transition-colors"
          >
            Dashboard
          </Link>
          <Link
            href="/features"
            className="hover:text-[#FF4742] transition-colors"
          >
            Features
          </Link>
          <Link
            href="/pricing"
            className="hover:text-[#FF4742] transition-colors"
          >
            Pricing
          </Link>
          <Link
            href="/pro"
            className="hover:text-[#FF4742] transition-colors"
          >
            Pro
          </Link>
          <Link
            href="/tools/cv-tailor"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900/60 text-xs font-bold text-[#FF4742] hover:bg-red-100 transition-colors"
          >
            <span>✨ AI CV Tailor</span>
          </Link>
        </nav>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* Primary Candidate Conversion CTA */}
          {isSignedIn && !isOnboardingCompleted ? (
            <Link
              href="/onboarding"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-sm font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all active:scale-95"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Complete Onboarding →</span>
            </Link>
          ) : !hasActiveSubscription ? (
            <button
              type="button"
              onClick={openUpgradeModal}
              data-ml-goal="pricing_cta"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-sm font-bold rounded-lg bg-[#FF4742] hover:bg-[#e03a35] text-white shadow-sm hover:shadow transition-all active:scale-95 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Unlock Companies ($3.99/wk)</span>
            </button>
          ) : (
            <Link
              href="/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 transition-colors"
            >
              <span>✓ Pro Unlocked</span>
            </Link>
          )}

          {/* Auth & Theme buttons */}
          <AuthButtons />
          <ThemeToggle />

          {/* Mobile menu toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden w-10 h-10 flex items-center justify-center rounded-lg text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-4 py-4 space-y-3">
          <div className="grid grid-cols-2 gap-2 text-sm">
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="p-3 min-h-[44px] flex items-center rounded-xl bg-neutral-50 dark:bg-neutral-900 font-semibold text-neutral-800 dark:text-neutral-200"
            >
              🔍 Browse Jobs
            </Link>
            <Link
              href="/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="p-3 min-h-[44px] flex items-center rounded-xl bg-neutral-50 dark:bg-neutral-900 font-semibold text-neutral-800 dark:text-neutral-200"
            >
              👤 Account &amp; Alerts
            </Link>
            <Link
              href="/remote-dev-jobs"
              onClick={() => setMobileMenuOpen(false)}
              className="p-3 min-h-[44px] flex items-center rounded-xl bg-neutral-50 dark:bg-neutral-900 font-semibold text-neutral-800 dark:text-neutral-200"
            >
              💻 Engineering
            </Link>
            <Link
              href="/remote-design-jobs"
              onClick={() => setMobileMenuOpen(false)}
              className="p-3 min-h-[44px] flex items-center rounded-xl bg-neutral-50 dark:bg-neutral-900 font-semibold text-neutral-800 dark:text-neutral-200"
            >
              🎨 Design
            </Link>
            <Link
              href="/remote-marketing-jobs"
              onClick={() => setMobileMenuOpen(false)}
              className="p-3 min-h-[44px] flex items-center rounded-xl bg-neutral-50 dark:bg-neutral-900 font-semibold text-neutral-800 dark:text-neutral-200"
            >
              📈 Marketing
            </Link>
            <Link
              href="/features"
              onClick={() => setMobileMenuOpen(false)}
              className="p-3 min-h-[44px] flex items-center rounded-xl bg-neutral-50 dark:bg-neutral-900 font-semibold text-neutral-800 dark:text-neutral-200"
            >
              ✨ Features
            </Link>
            <Link
              href="/pricing"
              onClick={() => setMobileMenuOpen(false)}
              className="p-3 min-h-[44px] flex items-center rounded-xl bg-neutral-50 dark:bg-neutral-900 font-semibold text-neutral-800 dark:text-neutral-200"
            >
              💳 Pricing
            </Link>
            <Link
              href="/pro"
              onClick={() => setMobileMenuOpen(false)}
              className="p-3 min-h-[44px] flex items-center rounded-xl bg-neutral-50 dark:bg-neutral-900 font-semibold text-neutral-800 dark:text-neutral-200 col-span-2"
            >
              🚀 Direct ATS Pro Plans
            </Link>
            <Link
              href="/tools/cv-tailor"
              onClick={() => setMobileMenuOpen(false)}
              className="p-3 min-h-[44px] flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-950/40 font-bold text-[#FF4742] col-span-2 border border-red-200 dark:border-red-900/60"
            >
              <span>✨ AI CV &amp; Cover Letter Studio (PDF)</span>
            </Link>
          </div>
          <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex justify-center">
            {isSignedIn && !isOnboardingCompleted ? (
              <Link
                href="/onboarding"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full min-h-[44px] py-3 flex items-center justify-center text-center text-sm font-bold rounded-xl bg-blue-600 text-white shadow-sm"
              >
                Complete Onboarding &rarr;
              </Link>
            ) : !hasActiveSubscription ? (
              <button
                type="button"
                data-ml-goal="pricing_cta"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openUpgradeModal();
                }}
                className="w-full min-h-[44px] py-3 flex items-center justify-center text-center text-sm font-bold rounded-xl bg-[#FF4742] text-white shadow-sm cursor-pointer"
              >
                Unlock Company Names — From $3.99/week
              </button>
            ) : (
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full min-h-[44px] py-3 flex items-center justify-center text-center text-sm font-bold rounded-xl bg-emerald-600 text-white shadow-sm"
              >
                Manage Pro Account &rarr;
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
