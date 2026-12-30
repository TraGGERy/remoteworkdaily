"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useUser } from "@clerk/nextjs";
import { useAppAuth } from "./auth-provider";
import { normalizeCategoryIds } from "@/lib/constants";
import {
  DEFAULT_USER_PREFERENCES,
  normalizeUserPreferences,
  type UserJobPreferences,
} from "@/lib/user-preferences";

interface SubscriptionContextType {
  isSignedIn: boolean;
  hasActiveSubscription: boolean;
  isLoading: boolean;
  userEmail: string | null;
  subscriptionPlan: string | null;
  passExpiresAt: string | null;
  passDaysRemaining: number | null;
  selectedCategories: string[];
  updateSelectedCategories: (categories: string[]) => Promise<void>;
  userPreferences: UserJobPreferences;
  updateUserPreferences: (prefs: Partial<UserJobPreferences>) => Promise<boolean>;
  isUpgradeModalOpen: boolean;
  setUpgradeModalOpen: (open: boolean) => void;
  openUpgradeModal: () => void;
  closeUpgradeModal: () => void;
  refreshSubscription: () => Promise<void>;
  simulateSubscription: (active: boolean, plan?: string) => void;
  cancelSubscription: () => Promise<boolean>;
  signOutSession: () => Promise<void>;
  deleteAccount: (options?: { cancelPlanFirst?: boolean; email?: string }) => Promise<{
    success: boolean;
    error?: string;
    hasActiveSubscription?: boolean;
  }>;
  isOnboardingCompleted: boolean;
  markOnboardingCompleted: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextType>({
  isSignedIn: false,
  hasActiveSubscription: false,
  isLoading: true,
  userEmail: null,
  subscriptionPlan: null,
  passExpiresAt: null,
  passDaysRemaining: null,
  selectedCategories: [],
  updateSelectedCategories: async () => {},
  userPreferences: DEFAULT_USER_PREFERENCES,
  updateUserPreferences: async () => false,
  isUpgradeModalOpen: false,
  setUpgradeModalOpen: () => {},
  openUpgradeModal: () => {},
  closeUpgradeModal: () => {},
  refreshSubscription: async () => {},
  simulateSubscription: () => {},
  cancelSubscription: async () => false,
  signOutSession: async () => {},
  deleteAccount: async () => ({ success: false, error: "Context not initialized" }),
  isOnboardingCompleted: false,
  markOnboardingCompleted: async () => {},
});

export function useSubscription() {
  return useContext(SubscriptionContext);
}

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const { isConfigured } = useAppAuth();
  const [isUpgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [simulatedSub, setSimulatedSub] = useState<boolean | null>(null);
  const [hasServerSub, setHasServerSub] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState(true);
  const [subscriptionPlan, setSubscriptionPlan] = useState<string | null>(null);
  const [passExpiresAt, setPassExpiresAt] = useState<string | null>(null);
  const [passDaysRemaining, setPassDaysRemaining] = useState<number | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [userPreferences, setUserPreferences] = useState<UserJobPreferences>(
    DEFAULT_USER_PREFERENCES
  );
  const wasClerkSignedInRef = useRef(false);
  const [storedEmail, setStoredEmail] = useState<string | null>(null);
  const [isOnboardingCompleted, setIsOnboardingCompleted] = useState<boolean>(false);

  // Safely hook into Clerk if configured
  let clerkUser: ReturnType<typeof useUser>["user"] = null;
  let clerkIsLoaded = true;
  let clerkIsSignedIn = false;

  try {
    // Only call Clerk's useUser when ClerkProvider is active
    if (isConfigured) {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      const auth = useUser();
      clerkUser = auth.user;
      clerkIsLoaded = auth.isLoaded;
      clerkIsSignedIn = Boolean(auth.isSignedIn);
    }
  } catch {
    // Fallback if Clerk isn't initialized
    clerkUser = null;
    clerkIsLoaded = true;
    clerkIsSignedIn = false;
  }

  const primaryEmail =
    clerkUser?.primaryEmailAddress?.emailAddress ||
    clerkUser?.emailAddresses?.[0]?.emailAddress ||
    null;

  // Identify logged-in users with Minilytics analytics
  useEffect(() => {
    if (clerkIsSignedIn && clerkUser && primaryEmail) {
      window.minilytics?.("identify", {
        user_id: clerkUser.id,
        email: primaryEmail,
        name: clerkUser.fullName || clerkUser.firstName || primaryEmail.split("@")[0],
      });
    }
  }, [clerkIsSignedIn, clerkUser, primaryEmail]);

  // Check subscription status from server
  const checkSubscription = useCallback(async (email: string | null) => {
    if (email) {
      setStoredEmail(email);
    }
    if (!email) {
      setHasServerSub(false);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const res = await fetch(`/api/user/subscription?email=${encodeURIComponent(email)}`);
      if (res.ok) {
        const data = await res.json();
        setHasServerSub(Boolean(data.active));
        if (data.active && data.pass) {
          setSubscriptionPlan(data.pass.plan || "monthly");
          setPassExpiresAt(data.expiresAt || data.pass.expires_at || null);
          setPassDaysRemaining(typeof data.daysRemaining === "number" ? data.daysRemaining : null);
        } else {
          setSubscriptionPlan(null);
          setPassExpiresAt(null);
          setPassDaysRemaining(null);
          setSimulatedSub(null);
          if (typeof window !== "undefined") {
            localStorage.removeItem("remotework_active_subscription");
            localStorage.removeItem("remotework_subscription_plan");
          }
        }
        if (data.onboardingCompleted) {
          if (typeof window !== "undefined") {
            localStorage.setItem("rwd_onboarding_completed", "true");
            sessionStorage.setItem("rwd_onboarding_completed", "true");
            document.cookie = "rwd_onboarding_completed=true; path=/; max-age=31536000; SameSite=Lax";
          }
          setIsOnboardingCompleted(true);
        }
        if (data.userPreferences) {
          const normalizedPrefs = normalizeUserPreferences({
            ...data.userPreferences,
            selectedCategories:
              Array.isArray(data.selectedCategories) && data.selectedCategories.length > 0
                ? data.selectedCategories
                : data.userPreferences.selectedCategories,
          });
          setUserPreferences(normalizedPrefs);
          setSelectedCategories(normalizedPrefs.selectedCategories);
          if (typeof window !== "undefined") {
            localStorage.setItem("rwd_user_preferences", JSON.stringify(normalizedPrefs));
            localStorage.setItem(
              "rwd_selected_categories",
              JSON.stringify(normalizedPrefs.selectedCategories)
            );
          }
        } else if (Array.isArray(data.selectedCategories) && data.selectedCategories.length > 0) {
          const normalized = normalizeCategoryIds(data.selectedCategories);
          setSelectedCategories(normalized);
          setUserPreferences((prev) => ({ ...prev, selectedCategories: normalized }));
          if (typeof window !== "undefined") {
            localStorage.setItem("rwd_selected_categories", JSON.stringify(normalized));
          }
        }
      } else {
        setHasServerSub(false);
        setSubscriptionPlan(null);
        if (res.status === 401 || res.status === 403) {
          setSimulatedSub(null);
          if (typeof window !== "undefined") {
            localStorage.removeItem("remotework_active_subscription");
            localStorage.removeItem("remotework_subscription_plan");
          }
        }
      }
    } catch (err) {
      console.warn("Could not check subscription status:", err);
      setHasServerSub(false);
      setSubscriptionPlan(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Sync state on mount and when user changes
  useEffect(() => {
    const isSubscriptionReturn =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("subscription") === "success";

    // Hydrate persisted client preferences & onboarding state after mount (avoids SSR/client React #418 mismatch)
    if (typeof window !== "undefined") {
      try {
        const savedPrefs = localStorage.getItem("rwd_user_preferences");
        if (savedPrefs) {
          const parsedPrefs = normalizeUserPreferences(JSON.parse(savedPrefs));
          setTimeout(() => {
            setUserPreferences(parsedPrefs);
            if (parsedPrefs.selectedCategories.length > 0) {
              setSelectedCategories(parsedPrefs.selectedCategories);
            }
          }, 0);
        }
        const savedCats = localStorage.getItem("rwd_selected_categories");
        if (savedCats) {
          const parsed = JSON.parse(savedCats);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const normalized = normalizeCategoryIds(parsed);
            setTimeout(() => {
              setSelectedCategories(normalized);
              setUserPreferences((prev) => ({ ...prev, selectedCategories: normalized }));
            }, 0);
          }
        }
      } catch {}

      const localCompleted = localStorage.getItem("rwd_onboarding_completed") === "true";
      const sessionCompleted = sessionStorage.getItem("rwd_onboarding_completed") === "true";
      const cookieCompleted = document.cookie.includes("rwd_onboarding_completed=true");
      if (localCompleted || sessionCompleted || cookieCompleted) {
        setTimeout(() => setIsOnboardingCompleted(true), 0);
      }
    }

    // Check local storage for simulation or cached pass (will be verified against server below)
    const cached = typeof window !== "undefined" ? localStorage.getItem("remotework_active_subscription") : null;
    if (cached !== null) {
      setTimeout(() => {
        setSimulatedSub(cached === "true");
      }, 0);
    }
    const cachedPlan = typeof window !== "undefined" ? localStorage.getItem("remotework_subscription_plan") : null;
    if (cachedPlan) {
      setTimeout(() => {
        setSubscriptionPlan(cachedPlan);
      }, 0);
    }

    const storedEmailFromStorage =
      typeof window !== "undefined"
        ? localStorage.getItem("remotework_user_email") ||
          (() => {
            try {
              const draft = localStorage.getItem("careerhound_onboarding_draft");
              return draft ? JSON.parse(draft).candidateEmail : null;
            } catch {
              return null;
            }
          })()
        : null;

    if (storedEmailFromStorage) {
      setTimeout(() => {
        setStoredEmail(storedEmailFromStorage);
      }, 0);
    }

    const emailToCheck = primaryEmail || storedEmailFromStorage;

    if (emailToCheck || isSubscriptionReturn) {
      setTimeout(() => {
        if (emailToCheck) {
          checkSubscription(emailToCheck);
        } else {
          // Verify via server session/cookies if returning from checkout without stored email
          fetch("/api/user/subscription")
            .then(async (res) => {
              if (!res.ok) {
                setHasServerSub(false);
                setSimulatedSub(null);
                return;
              }
              const data = await res.json();
              setHasServerSub(Boolean(data.active));
              if (data.active && data.pass) {
                setSubscriptionPlan(data.pass.plan || "monthly");
                setPassExpiresAt(data.expiresAt || data.pass.expires_at || null);
                setPassDaysRemaining(typeof data.daysRemaining === "number" ? data.daysRemaining : null);
              } else {
                setSimulatedSub(null);
                setSubscriptionPlan(null);
                if (typeof window !== "undefined") {
                  localStorage.removeItem("remotework_active_subscription");
                  localStorage.removeItem("remotework_subscription_plan");
                }
              }
              if (data.onboardingCompleted) {
                if (typeof window !== "undefined") {
                  localStorage.setItem("rwd_onboarding_completed", "true");
                  sessionStorage.setItem("rwd_onboarding_completed", "true");
                  document.cookie = "rwd_onboarding_completed=true; path=/; max-age=31536000; SameSite=Lax";
                }
                setIsOnboardingCompleted(true);
              }
            })
            .catch(() => {
              setHasServerSub(false);
            })
            .finally(() => {
              setIsLoading(false);
            });
        }
      }, 0);
    } else {
      setTimeout(() => {
        setIsLoading(false);
      }, 0);
    }
  }, [primaryEmail, checkSubscription]);

  // Sync Clerk user onboarding metadata with localStorage and detect Clerk sign-out
  useEffect(() => {
    if (isConfigured && clerkIsLoaded) {
      if (clerkIsSignedIn) {
        wasClerkSignedInRef.current = true;
      } else if (wasClerkSignedInRef.current && !clerkIsSignedIn) {
        wasClerkSignedInRef.current = false;
        fetch("/api/user/session", { method: "DELETE" }).catch(() => {});
        if (typeof window !== "undefined") {
          localStorage.removeItem("remotework_user_email");
          localStorage.removeItem("remotework_active_subscription");
          localStorage.removeItem("remotework_subscription_plan");
          localStorage.removeItem("rwd_onboarding_completed");
          localStorage.removeItem("rwd_selected_categories");
          localStorage.removeItem("rwd_user_preferences");
          sessionStorage.removeItem("rwd_onboarding_completed");
          sessionStorage.removeItem("rwd_onboarding_shown");
          document.cookie = "rwd_onboarding_completed=; path=/; max-age=0";
          document.cookie = "onboarding_completed=; path=/; max-age=0";
        }
        setTimeout(() => {
          setSimulatedSub(false);
          setHasServerSub(false);
          setSubscriptionPlan(null);
          setStoredEmail(null);
          setIsOnboardingCompleted(false);
          setSelectedCategories([]);
          setUserPreferences(DEFAULT_USER_PREFERENCES);
        }, 0);
      }
    }
  }, [isConfigured, clerkIsLoaded, clerkIsSignedIn]);

  useEffect(() => {
    if (clerkUser) {
      const userCompleted = Boolean(clerkUser.unsafeMetadata?.onboarding_completed);
      const localCompleted = typeof window !== "undefined" && (
        localStorage.getItem("rwd_onboarding_completed") === "true" ||
        document.cookie.includes("rwd_onboarding_completed=true")
      );

      if (userCompleted) {
        if (typeof window !== "undefined") {
          localStorage.setItem("rwd_onboarding_completed", "true");
          sessionStorage.setItem("rwd_onboarding_completed", "true");
          document.cookie = "rwd_onboarding_completed=true; path=/; max-age=31536000; SameSite=Lax";
        }
        setTimeout(() => {
          setIsOnboardingCompleted(true);
        }, 0);
      } else if (localCompleted) {
        if (typeof window !== "undefined") {
          document.cookie = "rwd_onboarding_completed=true; path=/; max-age=31536000; SameSite=Lax";
        }
        // Sync local completion to Clerk metadata so it persists across other devices/browsers
        clerkUser.update({
          unsafeMetadata: {
            ...clerkUser.unsafeMetadata,
            onboarding_completed: true,
          },
        }).catch(() => {});
        setTimeout(() => {
          setIsOnboardingCompleted(true);
        }, 0);
      }
    }
  }, [clerkUser]);

  const markOnboardingCompleted = useCallback(async () => {
    if (typeof window !== "undefined") {
      const email =
        localStorage.getItem("remotework_user_email") ||
        (() => {
          try {
            const draft = localStorage.getItem("careerhound_onboarding_draft");
            return draft ? JSON.parse(draft).candidateEmail : null;
          } catch {
            return null;
          }
        })();
      if (email) {
        setStoredEmail(email);
      }
      localStorage.setItem("rwd_onboarding_completed", "true");
      sessionStorage.setItem("rwd_onboarding_completed", "true");
      sessionStorage.setItem("rwd_onboarding_shown", "true");
      document.cookie = "rwd_onboarding_completed=true; path=/; max-age=31536000; SameSite=Lax";
    }
    setIsOnboardingCompleted(true);
    // Only fire real signup_completed if a valid email is verified/stored or user is authenticated
    const activeEmail =
      storedEmail ||
      (typeof window !== "undefined" ? localStorage.getItem("remotework_user_email") : null) ||
      clerkUser?.primaryEmailAddress?.emailAddress;
    if (activeEmail && activeEmail.includes("@")) {
      window.minilytics?.("goal", "signup_completed");
    } else {
      window.minilytics?.("goal", "onboarding_modal_dismissed");
    }

    if (clerkUser) {
      try {
        await clerkUser.update({
          unsafeMetadata: {
            ...clerkUser.unsafeMetadata,
            onboarding_completed: true,
          },
        });
      } catch (err) {
        console.warn("Failed to update Clerk user onboarding metadata:", err);
      }
    }
  }, [clerkUser, storedEmail]);

  const updateSelectedCategories = useCallback(
    async (categories: string[]) => {
      const normalized = normalizeCategoryIds(categories);
      setSelectedCategories(normalized);
      setUserPreferences((prev) => {
        const next = { ...prev, selectedCategories: normalized };
        if (typeof window !== "undefined") {
          localStorage.setItem("rwd_user_preferences", JSON.stringify(next));
        }
        return next;
      });
      if (typeof window !== "undefined") {
        localStorage.setItem("rwd_selected_categories", JSON.stringify(normalized));
      }
      const completed =
        isOnboardingCompleted ||
        (typeof window !== "undefined" &&
          localStorage.getItem("rwd_onboarding_completed") === "true");
      if (!completed) {
        return;
      }
      const activeEmail =
        primaryEmail ||
        storedEmail ||
        (typeof window !== "undefined" ? localStorage.getItem("remotework_user_email") : null);
      if (activeEmail && activeEmail.includes("@")) {
        try {
          await fetch("/api/user/digest-preferences", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: activeEmail,
              selectedCategories: normalized,
              target_roles: normalized,
            }),
          });
        } catch (err) {
          console.warn("Failed to persist selected categories:", err);
        }
      }
    },
    [isOnboardingCompleted, primaryEmail, storedEmail]
  );

  const updateUserPreferences = useCallback(
    async (prefs: Partial<UserJobPreferences>): Promise<boolean> => {
      const next = normalizeUserPreferences({
        ...userPreferences,
        ...prefs,
      });
      setUserPreferences(next);
      setSelectedCategories(next.selectedCategories);
      if (typeof window !== "undefined") {
        localStorage.setItem("rwd_user_preferences", JSON.stringify(next));
        localStorage.setItem("rwd_selected_categories", JSON.stringify(next.selectedCategories));
      }

      const activeEmail =
        primaryEmail ||
        storedEmail ||
        (typeof window !== "undefined" ? localStorage.getItem("remotework_user_email") : null);

      if (activeEmail && activeEmail.includes("@")) {
        try {
          const res = await fetch("/api/user/digest-preferences", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: activeEmail,
              selectedCategories: next.selectedCategories,
              target_roles: next.selectedCategories,
              min_salary: next.minSalary,
              preferred_location: next.preferredLocation,
              workplaceType: next.workplaceType,
              experienceLevel: next.experienceLevel,
            }),
          });
          return res.ok;
        } catch (err) {
          console.warn("Failed to persist user job preferences:", err);
          return false;
        }
      }
      return true;
    },
    [userPreferences, primaryEmail, storedEmail]
  );

  const signOutSession = useCallback(async () => {
    try {
      await fetch("/api/user/session", { method: "DELETE" });
    } catch {
      // Ignore network errors
    }
    setSimulatedSub(false);
    setHasServerSub(false);
    setSubscriptionPlan(null);
    setPassExpiresAt(null);
    setPassDaysRemaining(null);
    setStoredEmail(null);
    setIsOnboardingCompleted(false);
    setSelectedCategories([]);
    setUserPreferences(DEFAULT_USER_PREFERENCES);
    if (typeof window !== "undefined") {
      localStorage.removeItem("remotework_user_email");
      localStorage.removeItem("remotework_employer_email");
      localStorage.removeItem("remotework_active_subscription");
      localStorage.removeItem("remotework_subscription_plan");
      localStorage.removeItem("rwd_onboarding_completed");
      localStorage.removeItem("rwd_selected_categories");
      localStorage.removeItem("rwd_user_preferences");
      sessionStorage.removeItem("rwd_onboarding_completed");
      sessionStorage.removeItem("rwd_onboarding_shown");
      document.cookie = "rwd_onboarding_completed=; path=/; max-age=0";
      document.cookie = "onboarding_completed=; path=/; max-age=0";
      delete document.documentElement.dataset.signedIn;
    }
  }, []);

  const cancelSubscription = useCallback(async (): Promise<boolean> => {
    const storedEmail = typeof window !== "undefined" ? localStorage.getItem("remotework_user_email") : null;
    const emailToCancel = primaryEmail || storedEmail;

    // Instantly update client optimistic state
    setSimulatedSub(false);
    setHasServerSub(false);
    setSubscriptionPlan(null);
    if (typeof window !== "undefined") {
      localStorage.setItem("remotework_active_subscription", "false");
      localStorage.removeItem("remotework_subscription_plan");
    }

    if (!emailToCancel) {
      return true;
    }

    try {
      const res = await fetch("/api/user/subscription/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailToCancel }),
      });
      return res.ok;
    } catch (err) {
      console.warn("Failed to cancel subscription via API:", err);
      return true;
    }
  }, [primaryEmail]);

  const deleteAccount = useCallback(
    async (options?: { cancelPlanFirst?: boolean; email?: string }): Promise<{
      success: boolean;
      error?: string;
      hasActiveSubscription?: boolean;
    }> => {
      const storedEmail =
        typeof window !== "undefined"
          ? localStorage.getItem("remotework_user_email") ||
            localStorage.getItem("remotework_employer_email")
          : null;
      const emailToDelete = options?.email?.trim().toLowerCase() || primaryEmail || storedEmail;

      if (!emailToDelete) {
        return {
          success: false,
          error: "A valid email or active session is required to delete your account.",
        };
      }

      try {
        const res = await fetch("/api/user/delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: emailToDelete,
            cancelPlan: Boolean(options?.cancelPlanFirst),
          }),
        });

        const data = await res.json();

        if (!res.ok) {
          return {
            success: false,
            error: data.error || "Failed to delete account.",
            hasActiveSubscription: Boolean(data.hasActiveSubscription),
          };
        }

        // Reset client subscription state and wipe persisted credentials & server session
        await fetch("/api/user/session", { method: "DELETE" }).catch(() => {});
        setSimulatedSub(false);
        setHasServerSub(false);
        setSubscriptionPlan(null);
        setPassExpiresAt(null);
        setPassDaysRemaining(null);
        setStoredEmail(null);
        setIsOnboardingCompleted(false);
        setSelectedCategories([]);
        setUserPreferences(DEFAULT_USER_PREFERENCES);
        if (typeof window !== "undefined") {
          localStorage.removeItem("remotework_user_email");
          localStorage.removeItem("remotework_employer_email");
          localStorage.removeItem("remotework_active_subscription");
          localStorage.removeItem("remotework_subscription_plan");
          localStorage.removeItem("rwd_onboarding_completed");
          localStorage.removeItem("rwd_selected_categories");
          localStorage.removeItem("rwd_user_preferences");
          sessionStorage.removeItem("rwd_onboarding_completed");
          sessionStorage.removeItem("rwd_onboarding_shown");
          document.cookie = "rwd_onboarding_completed=; path=/; max-age=0";
          document.cookie = "onboarding_completed=; path=/; max-age=0";
          delete document.documentElement.dataset.signedIn;
        }

        return { success: true };
      } catch (err) {
        console.error("Account deletion network error:", err);
        return {
          success: false,
          error: "A network error occurred while deleting your account. Please try again.",
        };
      }
    },
    [primaryEmail]
  );

  const openUpgradeModal = () => setUpgradeModalOpen(true);
  const closeUpgradeModal = () => setUpgradeModalOpen(false);

  const simulateSubscription = (active: boolean, plan?: string) => {
    setSimulatedSub(active);
    if (typeof window !== "undefined") {
      localStorage.setItem("remotework_active_subscription", active ? "true" : "false");
      if (plan) {
        localStorage.setItem("remotework_subscription_plan", plan);
        setSubscriptionPlan(plan);
      } else if (!active) {
        localStorage.removeItem("remotework_subscription_plan");
        setSubscriptionPlan(null);
      }
    }
  };

  const refreshSubscription = async () => {
    const stored = typeof window !== "undefined" ? localStorage.getItem("remotework_user_email") : null;
    await checkSubscription(primaryEmail || stored || storedEmail);
  };

  // Determine final subscription & auth state:
  // Simulation takes precedence for dev testing; otherwise server status
  const hasActiveSubscription =
    simulatedSub !== null ? simulatedSub : hasServerSub;
  const isSignedIn = Boolean(clerkIsSignedIn || primaryEmail || storedEmail || hasActiveSubscription || isOnboardingCompleted);
  const effectiveIsLoading = isConfigured ? !clerkIsLoaded || isLoading : isLoading;

  useEffect(() => {
    if (typeof document === "undefined") return;
    if (isSignedIn) {
      document.documentElement.dataset.signedIn = "true";
    } else if (!effectiveIsLoading) {
      delete document.documentElement.dataset.signedIn;
    }
  }, [isSignedIn, effectiveIsLoading]);

  return (
    <SubscriptionContext.Provider
      value={{
        isSignedIn,
        hasActiveSubscription,
        isLoading: effectiveIsLoading,
        userEmail: primaryEmail || storedEmail,
        subscriptionPlan,
        passExpiresAt,
        passDaysRemaining,
        selectedCategories,
        updateSelectedCategories,
        userPreferences,
        updateUserPreferences,
        isUpgradeModalOpen,
        setUpgradeModalOpen,
        openUpgradeModal,
        closeUpgradeModal,
        refreshSubscription,
        simulateSubscription,
        cancelSubscription,
        signOutSession,
        deleteAccount,
        isOnboardingCompleted,
        markOnboardingCompleted,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}
