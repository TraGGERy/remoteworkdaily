"use client";

import React, { useState, useEffect } from "react";
import { Job } from "@/lib/types";
import {
  formatSalary,
  formatHourlyEquivalent,
  isTrueWorldwideJob,
  getCompetitionSignal,
  timeAgo,
  isEarlyAccessJob,
} from "@/lib/utils";
import { isJobSaved, toggleSaveJob, TRACKER_UPDATED_EVENT } from "@/lib/candidate-tracker";
import { BENEFITS_LIST } from "@/lib/constants";
import {
  Bookmark,
  Globe,
  MapPin,
  ArrowRight,
  X,
  Copy,
  Check,
  ShieldCheck,
  Users,
  Flame,
  Sparkles,
} from "lucide-react";
import { useSubscription } from "@/components/auth/subscription-context";
import { CompanyNameGate, useHydratedUnmaskedJob } from "./company-name-gate";
import { WorkInformation } from "./work-information";
import { GatedApplyAction } from "./gated-apply-action";
import { HrContactCard } from "./hr-contact-card";
import { AiResumeTailor } from "./ai-resume-tailor";
import { GovernmentEasyApplyModal } from "./government-easy-apply-modal";

interface JobDetailDrawerProps {
  job: Job;
  onClose: () => void;
  onNextJob?: () => void;
  onApply?: () => void;
}

export function JobDetailDrawer({
  job,
  onClose,
  onNextJob,
  onApply,
}: JobDetailDrawerProps) {
  const { hasActiveSubscription, openUpgradeModal } = useSubscription();
  const [copied, setCopied] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [showGovModal, setShowGovModal] = useState(false);

  const isInputMasked = !job.company || job.company === "Hidden Company";
  const hydratedJob = useHydratedUnmaskedJob({
    jobId: job.id,
    isMasked: isInputMasked,
    hasActiveSubscription,
  });
  const effectiveJob = hasActiveSubscription && hydratedJob ? hydratedJob : job;
  const isCompanyBlurred =
    !hasActiveSubscription || !effectiveJob.company || effectiveJob.company === "Hidden Company";

  const isGovJob = Boolean(effectiveJob.isPublicSector || effectiveJob.isGovernment);
  const isTask = Boolean(effectiveJob.isTask || effectiveJob.category === "tasks");

  const salaryText =
    isTask && effectiveJob.payoutReward
      ? effectiveJob.payoutReward
      : formatSalary(effectiveJob.salaryMin, effectiveJob.salaryMax, effectiveJob.salaryCurrency);
  const hourlyText =
    isTask && effectiveJob.payoutReward
      ? null
      : formatHourlyEquivalent(effectiveJob.salaryMin, effectiveJob.salaryMax, effectiveJob.salaryCurrency);
  const isWorldwide = isTrueWorldwideJob(effectiveJob.location, effectiveJob.workArrangement, effectiveJob.workplaceType);
  const competition = getCompetitionSignal(effectiveJob.appliesCount, effectiveJob.postedAt);
  const isEarlyAccess = isEarlyAccessJob(effectiveJob.postedAt);

  useEffect(() => {
    const syncBookmark = () => setBookmarked(isJobSaved(effectiveJob.id));
    syncBookmark();
    window.addEventListener(TRACKER_UPDATED_EVENT, syncBookmark);
    window.addEventListener("storage", syncBookmark);
    return () => {
      window.removeEventListener(TRACKER_UPDATED_EVENT, syncBookmark);
      window.removeEventListener("storage", syncBookmark);
    };
  }, [effectiveJob.id]);

  const handleToggleBookmark = () => {
    const res = toggleSaveJob({
      jobId: effectiveJob.id,
      slug: effectiveJob.slug,
      title: effectiveJob.title,
      company: isCompanyBlurred ? "" : effectiveJob.company,
      location: effectiveJob.location,
      salaryText,
      applyUrl:
        isCompanyBlurred || effectiveJob.applyUrl === "#unlock-company"
          ? ""
          : effectiveJob.applyUrl,
    });
    setBookmarked(res.saved);
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/jobs/${effectiveJob.id}/${effectiveJob.slug}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative mt-2 mb-6 p-4 sm:p-7 rounded-2xl border-2 border-[#FF4742]/40 bg-white dark:bg-neutral-900 shadow-xl transition-all">
      {/* Top Banner / Company Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <CompanyNameGate
              jobId={effectiveJob.id}
              companyName={effectiveJob.company}
              companyLogo={effectiveJob.companyLogo}
              companySlug={effectiveJob.companySlug}
              verified={effectiveJob.verified}
              variant="header"
              showLogo={true}
              logoSize="md"
              linkToCompany={true}
            />
            {isEarlyAccess && (
              <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950 text-[#FF4742] dark:text-red-400 border border-red-300 dark:border-red-800">
                <Flame className="w-3 h-3 fill-current" />
                <span>Early Access (&lt;6h)</span>
              </span>
            )}
          </div>
          <div>
            <h2 className="font-black text-lg sm:text-2xl text-neutral-900 dark:text-white tracking-tight break-words">
              {effectiveJob.title}
            </h2>
            <div className="flex flex-wrap items-center gap-2.5 mt-1.5 text-xs text-neutral-500 dark:text-neutral-400 font-medium">
              <span className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-md border text-[11px] ${
                effectiveJob.workplaceType === "on-site"
                  ? "bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                  : effectiveJob.workplaceType === "hybrid" || effectiveJob.workArrangement === "hybrid_high_pay"
                  ? "bg-purple-50 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800"
                  : isWorldwide
                  ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                  : "bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800"
              }`}>
                {effectiveJob.workplaceType === "on-site"
                  ? "🏢 On-site"
                  : effectiveJob.workplaceType === "hybrid" || effectiveJob.workArrangement === "hybrid_high_pay"
                  ? `🔀 Hybrid ${effectiveJob.daysInOffice ? `(${effectiveJob.daysInOffice})` : ""}`
                  : isWorldwide
                  ? "🌍 100% Worldwide (Anywhere)"
                  : "📍 Regional Remote"}
              </span>
              <span className="flex items-center gap-1">
                {effectiveJob.workplaceType === "on-site" || effectiveJob.workplaceType === "hybrid" ? (
                  <MapPin className="w-3.5 h-3.5 text-neutral-400" />
                ) : (
                  <Globe className="w-3.5 h-3.5 text-neutral-400" />
                )}
                <span>{effectiveJob.location}</span>
              </span>
              <span>•</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {salaryText}
                {hourlyText ? ` (${hourlyText})` : ""}
              </span>
              <span>•</span>
              <span>Posted {timeAgo(effectiveJob.postedAt)}</span>
            </div>
          </div>
        </div>

        {/* Share & Bookmark Actions */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            onClick={handleCopyLink}
            aria-label="Copy job link"
            className="p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{copied ? "Copied" : "Share"}</span>
          </button>
          <button
            onClick={handleToggleBookmark}
            aria-label={bookmarked ? "Remove saved job" : "Save job"}
            title={bookmarked ? "Saved to Dashboard (click to unsave)" : "Save job to Dashboard"}
            className={`p-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
              bookmarked
                ? "border-red-300 bg-red-50 dark:bg-red-950/40 dark:border-red-800 text-[#FF4742]"
                : "border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300"
            }`}
          >
            <Bookmark className={`w-4 h-4 ${bookmarked ? "fill-current" : ""}`} />
            <span className="hidden sm:inline">{bookmarked ? "Saved" : "Save"}</span>
          </button>
          <button
            onClick={onClose}
            aria-label="Close job preview"
            className="p-2 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Anti-Ghost Transparency & Competition Scorecard */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 py-4 border-b border-neutral-200 dark:border-neutral-800">
        <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200/80 dark:border-neutral-800">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-400">
            Remote Truth Check
          </div>
          <div className="text-xs font-bold text-neutral-900 dark:text-white mt-0.5">
            {job.workplaceType === "hybrid" || job.workArrangement === "hybrid_high_pay"
              ? `🔀 Hybrid (${job.daysInOffice || "2-3d in office"})`
              : isWorldwide
              ? "🌍 100% Anywhere (Zero Geo Trap)"
              : `📍 Regional (${job.location})`}
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200/80 dark:border-neutral-800">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-400">
            Upfront Pay Rate
          </div>
          <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
            {salaryText} {hourlyText ? `• ${hourlyText}` : ""}
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200/80 dark:border-neutral-800">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-400">
            Applicant Competition
          </div>
          <div
            className={`text-xs font-bold mt-0.5 flex items-center gap-1 ${
              competition.tier === "ultra_low"
                ? "text-emerald-600 dark:text-emerald-400"
                : competition.tier === "low"
                ? "text-amber-600 dark:text-amber-400"
                : "text-neutral-700 dark:text-neutral-300"
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{competition.shortLabel} (Early Window)</span>
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950/60 border border-neutral-200/80 dark:border-neutral-800">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-400">
            Application Portal
          </div>
          <div className="text-xs font-bold text-sky-600 dark:text-sky-400 mt-0.5 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Direct Career Portal (0 Fees)</span>
          </div>
        </div>
      </div>

      {/* 3-Step First-Job Winning Playbook */}
      <div className="my-4 p-4 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-gradient-to-r from-emerald-50/70 via-white to-sky-50/50 dark:from-emerald-950/20 dark:via-neutral-900 dark:to-sky-950/20">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            🎯 How to Land This Role (3-Step Playbook)
          </span>
          <span className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400">
            Beats 95% of generic applicants
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="p-2.5 rounded-xl bg-white/90 dark:bg-neutral-900/90 border border-neutral-200/70 dark:border-neutral-800">
            <span className="font-black text-emerald-600 dark:text-emerald-400 block">1. Tailor CV (60s)</span>
            <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">
              Click AI Tailor below to match {isCompanyBlurred ? "this role" : effectiveJob.company}&apos;s exact ATS keywords &amp; download PDF.
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-white/90 dark:bg-neutral-900/90 border border-neutral-200/70 dark:border-neutral-800">
            <span className="font-black text-[#FF4742] block">2. Apply Direct</span>
            <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">
              Submit straight to {isCompanyBlurred ? "the company" : effectiveJob.company}&apos;s official portal with verified direct ATS links.
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-white/90 dark:bg-neutral-900/90 border border-neutral-200/70 dark:border-neutral-800">
            <span className="font-black text-sky-600 dark:text-sky-400 block">3. DM Hiring Lead</span>
            <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">
              Copy the ready-made Sniper DM below &amp; message the hiring manager right after applying.
            </p>
          </div>
        </div>
      </div>

      {/* Verified Task & Bounty Metadata Dossier */}
      {isTask && (
        <div className="my-5 p-5 sm:p-6 rounded-2xl border-2 border-amber-400/50 bg-gradient-to-br from-amber-50/70 via-white to-orange-50/30 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-950 shadow-lg space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center font-black text-lg shrink-0">
                {job.payoutType === "bounty" ? "💰" : "⚡"}
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 block">
                  {job.payoutType === "bounty" ? "Verified Code Bounty" : "Verified Remote Task & Gig"}
                </span>
                <h4 className="text-base font-black text-neutral-900 dark:text-white">
                  {isCompanyBlurred ? "Verified Employer" : effectiveJob.company} • {effectiveJob.payoutReward || salaryText}
                </h4>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 text-xs">
            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700">
              <span className="text-[10px] font-bold text-neutral-400 block uppercase">Reward / Payout</span>
              <span className="font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5 block">{job.payoutReward || salaryText}</span>
            </div>

            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700">
              <span className="text-[10px] font-bold text-neutral-400 block uppercase">Estimated Time</span>
              <span className="font-extrabold text-neutral-900 dark:text-white mt-0.5 block">{job.estimatedTime || "Flexible"}</span>
            </div>

            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700">
              <span className="text-[10px] font-bold text-neutral-400 block uppercase">Difficulty</span>
              <span className="font-extrabold text-neutral-900 dark:text-white mt-0.5 block capitalize">{job.difficulty || "Easy"}</span>
            </div>

            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700">
              <span className="text-[10px] font-bold text-neutral-400 block uppercase">Payout Type</span>
              <span className="font-extrabold text-neutral-900 dark:text-white mt-0.5 block capitalize">{job.payoutType || "Fixed"}</span>
            </div>
          </div>
        </div>
      )}

      {/* Public Sector Official Dossier & Easy Apply Highlight */}
      {isGovJob && (
        <div className="my-5 p-5 sm:p-6 rounded-2xl border-2 border-[#003399]/40 bg-gradient-to-br from-blue-50/70 via-white to-amber-50/30 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-950 shadow-lg space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#003399] text-white flex items-center justify-center font-black text-lg shrink-0">
                🏛️
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-[#003399] dark:text-blue-400 block">
                  Official Public Sector Vacancy Notice
                </span>
                <h4 className="text-base font-black text-neutral-900 dark:text-white">
                  {isCompanyBlurred ? (
                    <button
                      type="button"
                      onClick={openUpgradeModal}
                      className="inline-flex items-center gap-1.5 cursor-pointer group"
                    >
                      <span className="blur-[5px] select-none">Verified Public Agency</span>
                      <span className="text-xs font-black text-[#FF4742] group-hover:underline">Unlock</span>
                    </button>
                  ) : (
                    effectiveJob.agency || effectiveJob.company
                  )}
                </h4>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!hasActiveSubscription) {
                  openUpgradeModal();
                } else {
                  setShowGovModal(true);
                }
              }}
              className="px-5 py-2.5 rounded-xl text-xs font-black bg-[#003399] hover:bg-[#002266] text-white shadow-md active:scale-95 transition-all flex items-center justify-center gap-2 self-start sm:self-auto cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>{hasActiveSubscription ? "Launch Easy Apply Assistant" : "Unlock Easy Apply Assistant"}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 text-xs">
            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700">
              <span className="text-[10px] font-bold text-neutral-400 block uppercase">Grade / Band</span>
              <span className="font-extrabold text-neutral-900 dark:text-white mt-0.5 block">{job.grade || "Civil Service"}</span>
            </div>

            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700">
              <span className="text-[10px] font-bold text-neutral-400 block uppercase">Eligibility</span>
              <span className="font-extrabold text-neutral-900 dark:text-white mt-0.5 block truncate">
                {job.eligibilityType === "citizenship_required" ? "Citizenship Required" : "Open Worldwide"}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700">
              <span className="text-[10px] font-bold text-neutral-400 block uppercase">Format Standard</span>
              <span className="font-extrabold text-neutral-900 dark:text-white mt-0.5 block truncate">
                {job.europassReady ? "🇪🇺 Europass Ready" : job.p11Ready ? "🇺🇳 UN P.11 Ready" : "Civil Service Standard"}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700">
              <span className="text-[10px] font-bold text-neutral-400 block uppercase">Vetting / Clearance</span>
              <span className="font-extrabold text-neutral-900 dark:text-white mt-0.5 block truncate">
                {job.securityClearanceRequired ? (job.securityClearanceLevel || "Vetting Required") : "Standard Clean Record"}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Tags & Perks Pills */}
      <div className="py-4 border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap gap-2">
        {(effectiveJob.tags || []).map((tag) => (
          <span
            key={tag}
            className="px-3 py-1 rounded-full text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700"
          >
            {tag}
          </span>
        ))}
      </div>

      {/* AI Profile Match & Resume Tailor */}
      <AiResumeTailor
        jobId={effectiveJob.id}
        jobTitle={effectiveJob.title}
        company={effectiveJob.company}
        description={effectiveJob.description}
      />

      {/* Benefits section if present */}
      {effectiveJob.benefits && effectiveJob.benefits.length > 0 && (
        <div className="py-4 border-b border-neutral-200 dark:border-neutral-800">
          <div className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2">
            Perks & Benefits
          </div>
          <div className="flex flex-wrap gap-2">
            {effectiveJob.benefits.map((bId) => {
              const b = BENEFITS_LIST.find((item) => item.id === bId);
              if (!b) return null;
              return (
                <span
                  key={b.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                >
                  <span>{b.icon}</span>
                  <span>{b.label}</span>
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Rich Job Description & Work Information */}
      <div className="py-6 border-b border-neutral-100 dark:border-neutral-800">
        <WorkInformation description={effectiveJob.description} isGated={true} />
      </div>

      {/* Direct HR Recruiter Contact Card */}
      <HrContactCard
        jobId={effectiveJob.id}
        employerEmail={effectiveJob.employerEmail}
        companyName={effectiveJob.company}
        jobTitle={effectiveJob.title}
      />

      {/* Inline Gated Application Action Box */}
      <div className="py-4">
        <GatedApplyAction
          jobId={effectiveJob.id}
          jobSlug={effectiveJob.slug}
          jobTitle={effectiveJob.title}
          company={effectiveJob.company}
          location={effectiveJob.location}
          salaryText={salaryText}
          applyUrl={effectiveJob.applyUrl}
          variant="inline"
          isEarlyAccess={isEarlyAccess}
          isTask={isTask}
          payoutType={effectiveJob.payoutType}
          payoutReward={effectiveJob.payoutReward}
          onApplySuccess={onApply}
        />
      </div>

      {/* Floating Action Bar at Bottom of Card */}
      <div className="sticky bottom-4 z-20 mt-6 p-3 sm:p-4 rounded-xl bg-neutral-900/95 dark:bg-neutral-950/95 text-white backdrop-blur-md shadow-2xl flex flex-wrap items-center justify-between gap-3 border border-neutral-800">
        <div className="hidden sm:flex flex-col">
          <span className="text-xs font-bold text-neutral-300 truncate max-w-[260px]">
            {effectiveJob.title}
          </span>
          <span className="text-[11px] text-neutral-400">
            at {isCompanyBlurred ? "Verified Employer" : effectiveJob.company} • {salaryText}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
          <GatedApplyAction
            jobId={effectiveJob.id}
            jobSlug={effectiveJob.slug}
            jobTitle={effectiveJob.title}
            company={effectiveJob.company}
            location={effectiveJob.location}
            salaryText={salaryText}
            applyUrl={effectiveJob.applyUrl}
            variant="floating"
            isEarlyAccess={isEarlyAccess}
            isTask={isTask}
            payoutType={effectiveJob.payoutType}
            payoutReward={effectiveJob.payoutReward}
            onApplySuccess={onApply}
          />

          {onNextJob && (
            <button
              onClick={onNextJob}
              className="inline-flex items-center gap-1 px-4 py-3 rounded-lg text-xs font-bold bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-neutral-700 transition-colors"
            >
              <span>Next job</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={onClose}
            className="px-4 py-3 rounded-lg text-xs font-bold bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white border border-neutral-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>

      {/* Public Sector Easy Apply Assistant Modal */}
      {isGovJob && hasActiveSubscription && (
        <GovernmentEasyApplyModal
          job={effectiveJob}
          isOpen={showGovModal}
          onClose={() => setShowGovModal(false)}
        />
      )}
    </div>
  );
}
