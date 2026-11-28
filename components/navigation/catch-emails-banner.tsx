"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Mail, Check, X } from "lucide-react";

export function CatchEmailsBanner() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [closed, setClosed] = useState(false);
  const [hasScrolled, setHasScrolled] = useState(false);

  useEffect(() => {
    const isClosed = sessionStorage.getItem("remoteok_catch_emails_closed");
    if (isClosed) {
      setTimeout(() => setClosed(true), 0);
      return;
    }
    const onScroll = () => {
      if (window.scrollY > 750) {
        setHasScrolled(true);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes("@")) return;
    setSubmitted(true);

    try {
      await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), category: "all" }),
      });
      window.minilytics?.("goal", "signup_completed");
    } catch (err) {
      console.warn("Newsletter subscription failed:", err);
    }

    setTimeout(() => {
      setClosed(true);
      sessionStorage.setItem("remoteok_catch_emails_closed", "true");
    }, 2500);
  };


  const handleClose = () => {
    setClosed(true);
    sessionStorage.setItem("remoteok_catch_emails_closed", "true");
  };

  if (closed || !hasScrolled) return null;

  return (
    <aside aria-label="Job alerts subscription" className="fixed bottom-0 left-0 right-0 z-30 p-3 sm:p-4 bg-neutral-900/95 dark:bg-neutral-950/95 text-white border-t border-neutral-800 backdrop-blur-md shadow-2xl transition-all">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3 sm:gap-4 pr-10 md:pr-0">
        <div className="flex items-center gap-3 text-center md:text-left">
          <div className="hidden sm:flex w-10 h-10 rounded-full bg-[#FF4742] items-center justify-center shrink-0">
            <Mail className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="font-bold text-sm sm:text-base leading-snug">
              Get notified of high-paying remote jobs with verified salaries
            </h2>
            <p className="text-xs text-neutral-400">
              Free daily digest of newly posted company-direct roles. Unsubscribe in 1 click.
            </p>
          </div>
        </div>

        {submitted ? (
          <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm py-1.5 px-4 bg-emerald-950/60 rounded-lg border border-emerald-800">
            <Check className="w-4 h-4" />
            <span>You&apos;re in! We&apos;ll email you new remote opportunities.</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex items-center gap-2 w-full md:w-auto">
            <input
              type="email"
              placeholder="Your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="px-3.5 py-2 text-xs sm:text-sm rounded-lg bg-neutral-800 border border-neutral-700 text-white placeholder-neutral-400 focus:outline-none focus:border-[#FF4742] w-full sm:w-64"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs sm:text-sm font-bold rounded-lg bg-[#FF4742] hover:bg-[#e03a35] text-white shrink-0 shadow transition-colors min-h-[38px]"
            >
              Get alerts
            </button>
            <Link
              href="/hire-remotely"
              className="hidden lg:inline-flex px-3.5 py-2 text-xs font-bold rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-neutral-700 shrink-0 transition-colors"
            >
              Post a job
            </Link>
          </form>
        )}

        <button
          onClick={handleClose}
          aria-label="Close notification"
          className="absolute top-2 right-2 md:static md:top-auto md:right-auto text-neutral-400 hover:text-white p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-neutral-800/60 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}
