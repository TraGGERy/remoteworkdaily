"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Lock, CheckCircle, ExternalLink, Sparkles, ArrowRight } from "lucide-react";
import { useSubscription } from "@/components/auth/subscription-context";
import { Job } from "@/lib/types";

const MASKED_PLACEHOLDER = "Hidden Company";

// Bounded in-memory cache of unmasked jobs fetched by authenticated paid subscribers
const MAX_CACHE_ENTRIES = 200;
const unmaskedJobByIdCache = new Map<string, Promise<Job | null>>();
const unmaskedJobByCompanyCache = new Map<string, Promise<Job | null>>();

function setBoundedCache<T>(cache: Map<string, T>, key: string, value: T) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = cache.keys().next().value;
    if (firstKey !== undefined) {
      cache.delete(firstKey);
    }
  }
  cache.set(key, value);
}

export function clearUnmaskedJobCache() {
  unmaskedJobByIdCache.clear();
  unmaskedJobByCompanyCache.clear();
}

export function fetchUnmaskedJobById(jobId: string): Promise<Job | null> {
  if (!jobId) return Promise.resolve(null);
  const cached = unmaskedJobByIdCache.get(jobId);
  if (cached) return cached;

  const promise = fetch(`/api/jobs?id=${encodeURIComponent(jobId)}`, {
    credentials: "include",
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = await res.json();
      const job = Array.isArray(data.jobs) && data.jobs.length > 0 ? (data.jobs[0] as Job) : null;
      if (!job || job.company === MASKED_PLACEHOLDER) {
        unmaskedJobByIdCache.delete(jobId);
        return null;
      }
      return job;
    })
    .catch(() => {
      unmaskedJobByIdCache.delete(jobId);
      return null;
    });

  setBoundedCache(unmaskedJobByIdCache, jobId, promise);
  return promise;
}

export function fetchUnmaskedJobByCompanySlug(companySlug: string): Promise<Job | null> {
  if (!companySlug) return Promise.resolve(null);
  const normalized = companySlug.toLowerCase().trim();
  const cached = unmaskedJobByCompanyCache.get(normalized);
  if (cached) return cached;

  const promise = fetch(`/api/jobs?company=${encodeURIComponent(normalized)}&limit=1`, {
    credentials: "include",
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = await res.json();
      const job = Array.isArray(data.jobs) && data.jobs.length > 0 ? (data.jobs[0] as Job) : null;
      if (!job || job.company === MASKED_PLACEHOLDER) {
        unmaskedJobByCompanyCache.delete(normalized);
        return null;
      }
      return job;
    })
    .catch(() => {
      unmaskedJobByCompanyCache.delete(normalized);
      return null;
    });

  setBoundedCache(unmaskedJobByCompanyCache, normalized, promise);
  return promise;
}

export function useHydratedUnmaskedJob(options: {
  jobId?: string;
  companySlug?: string;
  isMasked: boolean;
  hasActiveSubscription: boolean;
}): Job | null {
  const { jobId, companySlug, isMasked, hasActiveSubscription } = options;
  const [hydratedJob, setHydratedJob] = useState<Job | null>(null);

  useEffect(() => {
    if (!hasActiveSubscription || !isMasked) {
      return;
    }

    let cancelled = false;
    const loader = jobId
      ? fetchUnmaskedJobById(jobId)
      : companySlug
      ? fetchUnmaskedJobByCompanySlug(companySlug)
      : Promise.resolve(null);

    loader.then((resolved) => {
      if (!cancelled && resolved) {
        setHydratedJob(resolved);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [hasActiveSubscription, isMasked, jobId, companySlug]);

  return hasActiveSubscription ? hydratedJob : null;
}

interface CompanyNameGateProps {
  jobId?: string;
  companyName: string;
  companyLogo?: string;
  companySlug?: string;
  companyWebsite?: string;
  verified?: boolean;
  variant?: "inline" | "header" | "card" | "heading" | "website" | "text";
  showLogo?: boolean;
  logoSize?: "sm" | "md" | "lg";
  linkToCompany?: boolean;
  jobsCount?: number;
  headingPrefix?: string;
  headingSuffix?: string;
  className?: string;
  as?: "h1" | "h2" | "span";
}

export function CompanyNameGate({
  jobId,
  companyName,
  companyLogo,
  companySlug,
  companyWebsite,
  verified = false,
  variant = "inline",
  showLogo = false,
  logoSize = "md",
  linkToCompany = false,
  jobsCount,
  headingPrefix = "",
  headingSuffix = "",
  className = "",
  as = "span",
}: CompanyNameGateProps) {
  const { hasActiveSubscription, openUpgradeModal } = useSubscription();

  const isInputMasked = !companyName || companyName === MASKED_PLACEHOLDER;
  const hydratedJob = useHydratedUnmaskedJob({
    jobId,
    companySlug,
    isMasked: isInputMasked,
    hasActiveSubscription,
  });

  const resolvedName =
    hasActiveSubscription && hydratedJob?.company
      ? hydratedJob.company
      : companyName || MASKED_PLACEHOLDER;
  const resolvedLogo =
    hasActiveSubscription && hydratedJob?.companyLogo
      ? hydratedJob.companyLogo
      : hasActiveSubscription
      ? companyLogo
      : undefined;
  const resolvedSlug =
    hasActiveSubscription && hydratedJob?.companySlug
      ? hydratedJob.companySlug
      : hasActiveSubscription
      ? companySlug ||
        resolvedName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
      : "";
  const resolvedWebsite =
    hasActiveSubscription && hydratedJob?.companyWebsite
      ? hydratedJob.companyWebsite
      : hasActiveSubscription
      ? companyWebsite
      : undefined;

  const isBlurred = !hasActiveSubscription || resolvedName === MASKED_PLACEHOLDER;

  const handleUnlock = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    openUpgradeModal();
  };

  if (variant === "website") {
    if (isBlurred) {
      return (
        <button
          type="button"
          onClick={handleUnlock}
          className="inline-flex items-center gap-1 text-xs font-bold text-[#FF4742] hover:underline cursor-pointer"
        >
          <Lock className="w-3 h-3" />
          <span>Unlock Careers Site</span>
        </button>
      );
    }
    if (!resolvedWebsite) return null;
    return (
      <a
        href={resolvedWebsite}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-neutral-600 dark:text-neutral-300 hover:text-[#FF4742] transition-colors"
      >
        <span>Careers Site</span>
        <ExternalLink className="w-3 h-3" />
      </a>
    );
  }

  if (variant === "heading") {
    const HeadingTag = as;
    return (
      <HeadingTag className={className}>
        {headingPrefix}
        {isBlurred ? (
          <button
            type="button"
            onClick={handleUnlock}
            className="inline-flex items-center gap-1.5 align-baseline cursor-pointer group"
            title="Unlock verified company name"
          >
            <span className="blur-[6px] select-none px-1 bg-neutral-200/70 dark:bg-neutral-800/70 rounded">
              Verified Employer
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-black bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300/60 group-hover:bg-[#FF4742] group-hover:text-white group-hover:border-[#FF4742] transition-colors">
              <Lock className="w-3 h-3" />
              <span>Unlock</span>
            </span>
          </button>
        ) : (
          <span>{resolvedName}</span>
        )}
        {headingSuffix}
      </HeadingTag>
    );
  }

  if (variant === "text") {
    if (isBlurred) {
      return (
        <button
          type="button"
          onClick={handleUnlock}
          className={`inline-flex items-center gap-1 cursor-pointer ${className}`}
        >
          <span className="blur-[5px] select-none">Verified Employer</span>
          <Lock className="w-3 h-3 text-[#FF4742] shrink-0" />
        </button>
      );
    }
    return <span className={className}>{resolvedName}</span>;
  }

  const logoDimensions =
    logoSize === "lg"
      ? "w-16 h-16 sm:w-20 sm:h-20 rounded-2xl text-2xl sm:text-3xl"
      : logoSize === "sm"
      ? "w-11 h-11 sm:w-12 sm:h-12 rounded-xl text-lg"
      : "w-14 h-14 sm:w-16 sm:h-16 rounded-2xl text-2xl";

  if (variant === "card") {
    return (
      <div className="flex flex-col justify-between h-full">
        <div className="space-y-3">
          {showLogo && (
            <div className="flex items-center justify-between gap-3">
              <div
                className={`${logoDimensions} bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center shrink-0 overflow-hidden border border-neutral-200 dark:border-neutral-700`}
              >
                {isBlurred ? (
                  <button
                    type="button"
                    onClick={handleUnlock}
                    aria-label="Unlock company logo and name"
                    className="w-full h-full flex items-center justify-center bg-gradient-to-br from-amber-500/15 to-red-500/15 text-[#FF4742] cursor-pointer"
                  >
                    <Lock className="w-5 h-5" />
                  </button>
                ) : resolvedLogo ? (
                  <img
                    src={resolvedLogo}
                    alt={resolvedName}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <span className="font-black text-neutral-600 dark:text-neutral-300">
                    {resolvedName.charAt(0)}
                  </span>
                )}
              </div>

              {typeof jobsCount === "number" && (
                <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 shrink-0">
                  {jobsCount} {jobsCount === 1 ? "role" : "roles"}
                </span>
              )}
            </div>
          )}

          <div className="flex items-center gap-1.5 flex-wrap">
            {isBlurred ? (
              <button
                type="button"
                onClick={handleUnlock}
                className="inline-flex items-center gap-1.5 text-left cursor-pointer group"
              >
                <span className="font-bold text-base text-neutral-900 dark:text-white blur-[5px] select-none">
                  Verified Employer
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300/50 group-hover:bg-[#FF4742] group-hover:text-white transition-colors">
                  <Lock className="w-2.5 h-2.5" />
                  <span>Unlock</span>
                </span>
              </button>
            ) : linkToCompany && resolvedSlug ? (
              <Link
                href={`/companies/${resolvedSlug}`}
                className="inline-flex items-center gap-1.5 group"
              >
                <h2 className="font-bold text-base text-neutral-900 dark:text-white group-hover:text-[#FF4742] transition-colors line-clamp-1">
                  {resolvedName}
                </h2>
                <CheckCircle className="w-3.5 h-3.5 text-sky-500 fill-sky-500/20 shrink-0" />
              </Link>
            ) : (
              <>
                <h2 className="font-bold text-base text-neutral-900 dark:text-white group-hover:text-[#FF4742] transition-colors line-clamp-1">
                  {resolvedName}
                </h2>
                <CheckCircle className="w-3.5 h-3.5 text-sky-500 fill-sky-500/20 shrink-0" />
              </>
            )}
          </div>

          {typeof jobsCount === "number" && (
            <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2">
              Verified remote openings with transparent compensation and direct ATS applications.
            </p>
          )}
        </div>

        {typeof jobsCount === "number" && (
          <div className="pt-4 mt-4 border-t border-neutral-100 dark:border-neutral-800/80">
            {isBlurred ? (
              <button
                type="button"
                onClick={handleUnlock}
                className="w-full flex items-center justify-between text-xs font-bold text-[#FF4742] hover:underline cursor-pointer"
              >
                <span>
                  Unlock to view {jobsCount} {jobsCount === 1 ? "job" : "jobs"}
                </span>
                <Lock className="w-3.5 h-3.5 shrink-0" />
              </button>
            ) : resolvedSlug ? (
              <Link
                href={`/companies/${resolvedSlug}`}
                className="flex items-center justify-between text-xs font-semibold text-[#FF4742] hover:underline"
              >
                <span>
                  View {jobsCount} open {jobsCount === 1 ? "job" : "jobs"}
                </span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
              </Link>
            ) : null}
          </div>
        )}
      </div>
    );
  }

  // Header / Inline variants (used on /jobs/[id]/[slug] and /companies/[slug])
  return (
    <div className={`flex items-center gap-3 sm:gap-4 min-w-0 ${className}`}>
      {showLogo && (
        <div
          className={`${logoDimensions} bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center shrink-0 overflow-hidden border border-neutral-200 dark:border-neutral-700 shadow-sm`}
        >
          {isBlurred ? (
            <button
              type="button"
              onClick={handleUnlock}
              aria-label="Unlock company logo and name"
              className="w-full h-full bg-gradient-to-br from-amber-500/15 to-red-500/15 flex items-center justify-center text-[#FF4742] cursor-pointer hover:opacity-85 transition-opacity"
            >
              <Lock className="w-6 h-6" />
            </button>
          ) : resolvedLogo ? (
            <img
              src={resolvedLogo}
              alt={resolvedName}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="font-extrabold text-neutral-600 dark:text-neutral-300">
              {resolvedName.charAt(0)}
            </span>
          )}
        </div>
      )}

      <div className="flex items-center gap-2 flex-wrap min-w-0">
        {isBlurred ? (
          <button
            type="button"
            onClick={handleUnlock}
            className="inline-flex items-center gap-2 flex-wrap text-left cursor-pointer group"
          >
            <span className="font-extrabold text-base sm:text-lg text-neutral-500 dark:text-neutral-400 blur-[6px] select-none">
              Verified Employer
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300/60 group-hover:bg-[#FF4742] group-hover:text-white group-hover:border-[#FF4742] transition-colors">
              <Sparkles className="w-3 h-3" />
              <span>Unlock company</span>
            </span>
          </button>
        ) : linkToCompany && resolvedSlug ? (
          <Link
            href={`/companies/${resolvedSlug}`}
            className="font-extrabold text-base sm:text-lg text-neutral-900 dark:text-white hover:text-[#FF4742] dark:hover:text-[#FF4742] transition-colors hover:underline truncate"
          >
            {resolvedName}
          </Link>
        ) : as === "h1" ? (
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-neutral-900 dark:text-white tracking-tight truncate">
            {resolvedName}
          </h1>
        ) : (
          <span className="font-extrabold text-base sm:text-lg text-neutral-900 dark:text-white truncate">
            {resolvedName}
          </span>
        )}

        {!isBlurred && verified && (
          <CheckCircle className="w-4 h-4 text-sky-500 fill-sky-500/20 shrink-0" />
        )}
      </div>
    </div>
  );
}
