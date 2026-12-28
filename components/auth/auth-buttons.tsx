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
import { LogOut } from "lucide-react";

export function AuthButtons() {
  const router = useRouter();
  const { isConfigured } = useAppAuth();
  const { isSignedIn, signOutSession } = useSubscription();

  const handleSignOut = async () => {
    await signOutSession();
    router.push("/");
  };

  const renderSessionControls = (includeSignOut: boolean) => {
    if (!includeSignOut) return null;
    return (
      <button
        type="button"
        onClick={handleSignOut}
        title="Sign out"
        aria-label="Sign out"
        className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
      >
        <LogOut className="w-3.5 h-3.5" />
        <span className="hidden md:inline">Sign out</span>
      </button>
    );
  };

  if (isConfigured) {
    return (
      <div className="flex items-center gap-1.5 sm:gap-2">
        <Show when="signed-out">
          {isSignedIn ? (
            renderSessionControls(true)
          ) : (
            <>
              <SignInButton mode="modal" fallbackRedirectUrl="/#jobs-board">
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
