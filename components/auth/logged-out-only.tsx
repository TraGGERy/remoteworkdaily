"use client";

import React, { useEffect, useRef, useSyncExternalStore } from "react";
import { useSubscription } from "./subscription-context";

const emptySubscribe = () => () => {};

interface LoggedOutOnlyProps {
  children: React.ReactNode;
  /**
   * When true, resets scroll to the top of the page when this above-the-fold
   * section collapses upon sign-in so #jobs-board starts cleanly under the header.
   */
  resetScrollOnHide?: boolean;
}

export function LoggedOutOnly({
  children,
  resetScrollOnHide = false,
}: LoggedOutOnlyProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const { isSignedIn } = useSubscription();
  const wasSignedInRef = useRef(false);

  const shouldHide = mounted && isSignedIn;

  useEffect(() => {
    if (!resetScrollOnHide) return;
    if (shouldHide && !wasSignedInRef.current) {
      wasSignedInRef.current = true;
      if (typeof window !== "undefined") {
        if (window.location.hash === "#jobs-board" || window.scrollY > 0) {
          window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        }
      }
    } else if (!shouldHide) {
      wasSignedInRef.current = false;
    }
  }, [shouldHide, resetScrollOnHide]);

  if (shouldHide) {
    return null;
  }

  return <div data-logged-out-only="true">{children}</div>;
}
