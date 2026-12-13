"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppAuth } from "./auth-provider";
import { useSubscription } from "./subscription-context";
import {
  Show,
  SignInButton,
  SignUpButton,
  UserButton,
} from "@clerk/nextjs";
import { Sparkles, LogOut } from "lucide-react";

export function AuthButtons() {
  const router = useRouter();
  const { isConfigured } = useAppAuth();
  const {
    isSignedIn,
    isOnboardingCompleted,
    hasActiveSubscription,
    signOutSession,
    openUpgradeModal,
  } = useSubscription();

  const handleSignOut = async () => {
    await signOutSession();
    router.push("/");
  };

  const renderSessionControls = (includeSignOut: boolean) => (
    <div className="flex items-center gap-1.5 sm:gap-2">
      {!isOnboardingCompleted ? (
        <Link
          href="/onboarding"
          className="text-xs font-bold px-2.5 sm:px-3 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-xs whitespace-nowrap"
        >
          Finish Setup
        </Link>
      ) : (
        <Link
          href="/dashboard"
          className="text-xs font-semibold px-2.5 sm:px-3 py-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 transition-colors whitespace-nowrap"
        >
          Account
        </Link>
      )}

      {hasActiveSubscription ? (
        <Link
          href="/dashboard"
          className="hidden sm:inline-flex items-center gap-1 text-[11px] font-black uppercase px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300/50"
        >
          Pro
        </Link>
      ) : (
        <button
          type="button"
          onClick={openUpgradeModal}
          className="hidden sm:inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Sparkles className="w-3 h-3" />
          <span>Unlock Pro</span>
        </button>
      )}

      {includeSignOut && (
        <button
          type="button"
          onClick={handleSignOut}
          title="Sign out"
          aria-label="Sign out"
          className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Sign out</span>
        </button>
      )}
    </div>
  );

  if (isConfigured) {
    return (
      <div className="flex items-center gap-1.5 sm:gap-2">
        <Show when="signed-out">
          {isSignedIn ? (
            renderSessionControls(true)
          ) : (
            <>
              <SignInButton mode="modal">
                <button className="px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer">
                  Log in
                </button>
              </SignInButton>
              <SignUpButton mode="modal" forceRedirectUrl="/onboarding" fallbackRedirectUrl="/onboarding">
                <button
                  data-ml-goal="signup_click"
                  className="hidden sm:inline-block px-3.5 py-1.5 text-sm font-semibold rounded-lg bg-[#FF4742] text-white hover:bg-[#e03a35] transition-colors shadow-sm cursor-pointer"
                >
                  Sign up
                </button>
              </SignUpButton>
            </>
          )}
        </Show>
        <Show when="signed-in">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {renderSessionControls(false)}
            <UserButton />
          </div>
        </Show>
      </div>
    );
  }

  // Fallback / development mode buttons
  if (isSignedIn) {
    return renderSessionControls(true);
  }

  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <Link
        href="/sign-in"
        className="px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
      >
        Log in
      </Link>
      <Link
        href="/onboarding"
        data-ml-goal="signup_click"
        className="hidden sm:inline-block px-3.5 py-1.5 text-sm font-semibold rounded-lg bg-[#FF4742] text-white hover:bg-[#e03a35] transition-colors shadow-sm"
      >
        Join
      </Link>
    </div>
  );
}
