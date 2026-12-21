"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Clock, DollarSign, Lock, Sparkles, CheckCircle2 } from "lucide-react";
import { Job } from "@/lib/types";
import { formatSalary } from "@/lib/utils";
import { isPostedTodayUtcOrRecent } from "@/lib/filter-jobs";
import { useSubscription } from "@/components/auth/subscription-context";

interface HeroJobPreviewProps {
  initialJobs: Job[];
}

export function HeroJobPreview({ initialJobs }: HeroJobPreviewProps) {
  const { hasActiveSubscription, isSignedIn, openUpgradeModal } = useSubscription();
  const [hydratedJobs, setHydratedJobs] = useState<Job[] | null>(null);

  useEffect(() => {
    if (!hasActiveSubscription) {
      return;
    }

    let cancelled = false;
    fetch("/api/jobs?limit=3", { credentials: "include" })
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.jobs) && data.jobs.length > 0) {
          setHydratedJobs(data.jobs.slice(0, 3));
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [hasActiveSubscription]);

  const previewCards =
    hasActiveSubscription && hydratedJobs && hydratedJobs.length > 0
      ? hydratedJobs
      : initialJobs.slice(0, 3);

  return (
    <div className="space-y-2.5 min-w-0">
      {previewCards.map((job, idx) => {
        const salary = formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency);
        const isToday = isPostedTodayUtcOrRecent(job.postedAt);
        const isBlurred = !hasActiveSubscription || job.company === "Hidden Company";

        return (
          <div
            key={job.id}
            className={`min-w-0 overflow-hidden rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 p-4 shadow-sm hover:border-[#FF4742] transition-colors ${
              idx === 0 ? "md:ml-6" : idx === 1 ? "md:ml-3" : ""
            }`}
          >
            <div className="flex items-start justify-between gap-2 min-w-0">
              <a
                href="#jobs-board"
                title={job.title}
                className="min-w-0 flex-1 font-extrabold text-sm sm:text-base text-neutral-900 dark:text-white hover:text-[#FF4742] transition-colors truncate block"
              >
                {job.title}
              </a>
              {isToday && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-extrabold uppercase shrink-0">
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>Latest Today</span>
                </span>
              )}
            </div>

            <div className="mt-1 flex items-center justify-between gap-2 flex-wrap min-w-0">
              {isBlurred ? (
                <button
                  type="button"
                  onClick={openUpgradeModal}
                  className="inline-flex flex-wrap items-center gap-1.5 max-w-full text-left text-xs font-semibold text-neutral-500 dark:text-neutral-400 cursor-pointer group"
                >
                  <Lock className="w-3 h-3 text-[#FF4742] shrink-0" />
                  <span className="blur-[5px] select-none">Verified Employer</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300/60 text-[10px] font-black group-hover:bg-[#FF4742] group-hover:text-white group-hover:border-[#FF4742] transition-colors">
                    Unlock company
                  </span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5 max-w-full min-w-0 text-xs font-bold text-neutral-700 dark:text-neutral-300 truncate">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span className="truncate">{job.company}</span>
                </div>
              )}
            </div>

            {idx === 2 && (
              <div className="mt-2.5 space-y-1.5">
                {salary && (
                  <div className="flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400">
                    <DollarSign className="w-3.5 h-3.5" />
                    <span>{salary}</span>
                  </div>
                )}
                <div className="flex items-center gap-1 text-[11px] text-neutral-500">
                  <Clock className="w-3 h-3" />
                  <span>Posted directly on company site</span>
                </div>
                <div className="pt-1 flex flex-wrap items-center gap-2">
                  {isBlurred ? (
                    <>
                      <button
                        type="button"
                        onClick={openUpgradeModal}
                        data-ml-goal="pricing_cta"
                        data-ml-goal-location="hero_preview_card"
                        className="px-3.5 py-1.5 rounded-full bg-[#FF4742] hover:bg-[#e03a35] text-white text-[11px] font-black cursor-pointer shadow-xs transition-colors inline-flex items-center gap-1"
                      >
                        <Lock className="w-3 h-3" />
                        <span>Unlock Company &amp; Apply</span>
                      </button>
                      {!isSignedIn && (
                        <Link
                          href="/onboarding"
                          className="px-3 py-1.5 rounded-full border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:border-[#FF4742] text-[11px] font-bold transition-colors"
                        >
                          Personalize Feed
                        </Link>
                      )}
                    </>
                  ) : (
                    <>
                      <a
                        href="#jobs-board"
                        className="px-3 py-1 rounded-full bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-[11px] font-bold"
                      >
                        Apply Now
                      </a>
                      <a
                        href="#jobs-board"
                        className="px-3 py-1 rounded-full border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 text-[11px] font-bold"
                      >
                        More
                      </a>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
