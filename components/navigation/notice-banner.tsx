"use client";

import React, { useState, useEffect } from "react";
import { ExternalLink, X } from "lucide-react";

/**
 * Smart In-App Browser Rescue Bar.
 * Only renders when a visitor opens the site inside a restricted mobile WebView
 * (Facebook, Instagram, TikTok, LinkedIn), where Google OAuth & saved wallet payments often fail.
 * Normal desktop & mobile browsers stay 100% uncluttered so jobs appear above the fold.
 */
export function NoticeBanner() {
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const ua = navigator.userAgent || "";
    const inApp = /FBAN|FBAV|Instagram|TikTok|BytedanceWebview|LinkedInApp/i.test(ua);
    const wasDismissed = sessionStorage.getItem("rwd_webview_banner_dismissed") === "true";
    if (inApp && !wasDismissed) {
      setIsInAppBrowser(true);
    }
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem("rwd_webview_banner_dismissed", "true");
    } catch {}
  };

  if (!isInAppBrowser || dismissed) return null;

  return (
    <div className="relative border-b border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/50 py-2 px-3 sm:px-6 pr-10 text-center">
      <div className="max-w-5xl mx-auto flex items-center justify-center gap-2 text-xs font-medium text-amber-950 dark:text-amber-200">
        <ExternalLink className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
        <span>
          Using an in-app browser? Tap <strong>⋯</strong> &rarr; <strong>Open in Safari / Chrome</strong> for 1-tap apply &amp; Apple/Google Pay.
        </span>
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss browser notice"
        className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-amber-700/70 hover:text-amber-900 dark:text-amber-300 rounded-lg"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
