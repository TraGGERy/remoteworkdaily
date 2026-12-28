"use client";

import React, { useState } from "react";
import { SignUp } from "@clerk/nextjs";
import { useAppAuth } from "@/components/auth/auth-provider";
import { useSubscription } from "@/components/auth/subscription-context";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Mail, Sparkles, CheckCircle2 } from "lucide-react";

export default function SignUpPage() {
  const { isConfigured } = useAppAuth();
  const { refreshSubscription } = useSubscription();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDemoSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/user/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to create session. Please try again.");
        return;
      }

      if (typeof window !== "undefined") {
        localStorage.setItem("remotework_user_email", cleanEmail);
        if (data.onboardingCompleted) {
          localStorage.setItem("rwd_onboarding_completed", "true");
          sessionStorage.setItem("rwd_onboarding_completed", "true");
          document.cookie = "rwd_onboarding_completed=true; path=/; max-age=31536000; SameSite=Lax";
        } else {
          localStorage.removeItem("rwd_onboarding_completed");
          sessionStorage.removeItem("rwd_onboarding_completed");
          document.cookie = "rwd_onboarding_completed=; path=/; max-age=0";
        }
        if (Array.isArray(data.selectedCategories) && data.selectedCategories.length > 0) {
          localStorage.setItem("rwd_selected_categories", JSON.stringify(data.selectedCategories));
        }
        if (data.hasActiveSubscription) {
          localStorage.setItem("remotework_active_subscription", "true");
        } else {
          localStorage.removeItem("remotework_active_subscription");
        }
      }

      await refreshSubscription();
      router.push(data.onboardingCompleted ? "/#jobs-board" : "/onboarding");
    } catch {
      setError("Network error while creating account.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center py-12 px-4 sm:px-6 bg-neutral-50 dark:bg-neutral-950">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-900 dark:hover:text-white mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Remote Work Daily</span>
      </Link>

      <div className="w-full max-w-md">
        {isConfigured ? (
          <SignUp
            routing="path"
            path="/sign-up"
            forceRedirectUrl="/onboarding"
            fallbackRedirectUrl="/onboarding"
          />
        ) : (
          <div className="p-8 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xl space-y-5">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-[#FF4742] text-white flex items-center justify-center font-black text-sm tracking-tight mx-auto">
                RWD
              </div>
              <h1 className="text-xl font-black text-neutral-900 dark:text-white">
                Create your Remote Work Daily account
              </h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                Pick your job categories in 60 seconds and unlock verified direct ATS job alerts.
              </p>
            </div>

            <div className="space-y-1.5 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200/70 dark:border-neutral-800 text-xs text-neutral-700 dark:text-neutral-300">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Personalized role categories &amp; daily job stream</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Direct company ATS links (bypass LinkedIn crowds)</span>
              </div>
            </div>

            <form onSubmit={handleDemoSignUp} className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                  Your Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-white focus:outline-none focus:border-[#FF4742]"
                    autoFocus
                  />
                </div>
              </div>

              {error && (
                <p className="text-xs text-red-600 dark:text-red-400 font-medium">{error}</p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 px-4 rounded-xl text-sm font-bold bg-[#FF4742] text-white hover:bg-[#e03a35] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isSubmitting ? "Creating Account..." : "Continue to Onboarding →"}</span>
              </button>
            </form>

            <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-2 text-center">
              <Link
                href="/sign-in"
                className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:text-[#FF4742]"
              >
                Already have an account? Sign in
              </Link>
              <Link
                href="/onboarding"
                className="block text-xs text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              >
                Start onboarding without email first &rarr;
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
