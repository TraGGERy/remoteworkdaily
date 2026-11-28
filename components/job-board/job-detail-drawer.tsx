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
  CheckCircle,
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
  Lock,
} from "lucide-react";
import { useSubscription } from "@/components/auth/subscription-context";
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
  const { hasActiveSubscription } = useSubscription();
  const [copied, setCopied] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [showGovModal, setShowGovModal] = useState(false);
  const isGovJob = Boolean(job.isPublicSector || job.isGovernment);
  const isTask = Boolean(job.isTask || job.category === "tasks");

  const salaryText = isTask && job.payoutReward ? job.payoutReward : formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency);
  const hourlyText = isTask && job.payoutReward ? null : formatHourlyEquivalent(job.salaryMin, job.salaryMax, job.salaryCurrency);
  const isWorldwide = isTrueWorldwideJob(job.location, job.workArrangement, job.workplaceType);
  const competition = getCompetitionSignal(job.appliesCount, job.postedAt);
  const isEarlyAccess = isEarlyAccessJob(job.postedAt);
  const isLockedEarlyAccess = isEarlyAccess && !hasActiveSubscription;

  useEffect(() => {
    const syncBookmark = () => setBookmarked(isJobSaved(job.id));
    syncBookmark();
    window.addEventListener(TRACKER_UPDATED_EVENT, syncBookmark);
    window.addEventListener("storage", syncBookmark);
    return () => {
      window.removeEventListener(TRACKER_UPDATED_EVENT, syncBookmark);
      window.removeEventListener("storage", syncBookmark);
    };
  }, [job.id]);

  const handleToggleBookmark = () => {
    const res = toggleSaveJob({
      jobId: job.id,
      slug: job.slug,
      title: job.title,
      company: job.company,
      location: job.location,
      salaryText,
      applyUrl: job.applyUrl,
    });
    setBookmarked(res.saved);
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/jobs/${job.id}/${job.slug}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative mt-2 mb-6 p-4 sm:p-7 rounded-2xl border-2 border-[#FF4742]/40 bg-white dark:bg-neutral-900 shadow-xl transition-all">
      {/* Top Banner / Company Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center shrink-0 overflow-hidden border border-neutral-200 dark:border-neutral-700 shadow-inner">
            {isLockedEarlyAccess ? (
              <div
                className="w-full h-full bg-gradient-to-br from-amber-500/20 to-red-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400"
                title="Company name locked (Pro Early Access)"
              >
                <Lock className="w-6 h-6" />
              </div>
            ) : job.companyLogo ? (
              <img
                src={job.companyLogo}
                alt={job.company}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-extrabold text-2xl text-neutral-600 dark:text-neutral-300">
                {job.company.charAt(0)}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              {isLockedEarlyAccess ? (
                <span className="font-extrabold text-base sm:text-lg text-neutral-400 truncate flex items-center gap-2">
                  <span className="blur-[4px] select-none">{job.company}</span>
                  <span className="text-xs text-amber-600 dark:text-amber-400 font-extrabold">(Pro Early Access)</span>
                </span>
              ) : (
                <span className="font-extrabold text-base sm:text-lg text-neutral-900 dark:text-white truncate">
                  {job.company}
                </span>
              )}
              {job.verified && (
                <CheckCircle className="w-4 h-4 text-sky-500 fill-sky-500/20 shrink-0" />
              )}
              {isEarlyAccess && (
                <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950 text-[#FF4742] dark:text-red-400 border border-red-300 dark:border-red-800">
                  <Flame className="w-3 h-3 fill-current" />
                  <span>Early Access (&lt;6h)</span>
                </span>
              )}
            </div>
            <h2 className="font-black text-lg sm:text-2xl text-neutral-900 dark:text-white tracking-tight break-words">
              {job.title}
            </h2>
            <div className="flex flex-wrap items-center gap-2.5 mt-1.5 text-xs text-neutral-500 dark:text-neutral-400 font-medium">
              <span className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-md border text-[11px] ${
                job.workplaceType === "on-site"
                  ? "bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                  : job.workplaceType === "hybrid" || job.workArrangement === "hybrid_high_pay"
                  ? "bg-purple-50 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800"
                  : isWorldwide
                  ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                  : "bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800"
              }`}>
                {job.workplaceType === "on-site"
                  ? "🏢 On-site"
                  : job.workplaceType === "hybrid" || job.workArrangement === "hybrid_high_pay"
                  ? `🔀 Hybrid ${job.daysInOffice ? `(${job.daysInOffice})` : ""}`
                  : isWorldwide
                  ? "🌍 100% Worldwide (Anywhere)"
                  : "📍 Regional Remote"}
              </span>
              <span className="flex items-center gap-1">
                {job.workplaceType === "on-site" || job.workplaceType === "hybrid" ? (
                  <MapPin className="w-3.5 h-3.5 text-neutral-400" />
                ) : (
                  <Globe className="w-3.5 h-3.5 text-neutral-400" />
                )}
                <span>{job.location}</span>
              </span>
              <span>•</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {salaryText}
                {hourlyText ? ` (${hourlyText})` : ""}
              </span>
              <span>•</span>
              <span>Posted {timeAgo(job.postedAt)}</span>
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
              Click AI Tailor below to match {isLockedEarlyAccess ? "this role" : job.company}&apos;s exact ATS keywords &amp; download PDF.
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-white/90 dark:bg-neutral-900/90 border border-neutral-200/70 dark:border-neutral-800">
            <span className="font-black text-[#FF4742] block">2. Apply Direct</span>
            <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">
              Submit straight to {isLockedEarlyAccess ? "the company" : job.company}&apos;s official portal (3 free daily applies included).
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
                  {job.company} • {job.payoutReward || salaryText}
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
                  {job.agency || job.company}
                </h4>
              </div>
            </div>

            <button
              onClick={() => setShowGovModal(true)}
              className="px-5 py-2.5 rounded-xl text-xs font-black bg-[#003399] hover:bg-[#002266] text-white shadow-md active:scale-95 transition-all flex items-center justify-center gap-2 self-start sm:self-auto"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>Launch Easy Apply Assistant</span>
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
        {job.tags.map((tag) => (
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
        jobId={job.id}
        jobTitle={job.title}
        company={job.company}
        description={job.description}
      />

      {/* Benefits section if present */}
      {job.benefits && job.benefits.length > 0 && (
        <div className="py-4 border-b border-neutral-200 dark:border-neutral-800">
          <div className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2">
            Perks & Benefits
          </div>
          <div className="flex flex-wrap gap-2">
            {job.benefits.map((bId) => {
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
        <WorkInformation description={job.description} isGated={true} />
      </div>

      {/* Direct HR Recruiter Contact Card */}
      <HrContactCard
        employerEmail={job.employerEmail}
        companyName={job.company}
        jobTitle={job.title}
      />

      {/* Inline Gated Application Action Box */}
      <div className="py-4">
        <GatedApplyAction
          jobId={job.id}
          jobSlug={job.slug}
          jobTitle={job.title}
          company={job.company}
          location={job.location}
          salaryText={salaryText}
          applyUrl={job.applyUrl}
          variant="inline"
          isEarlyAccess={isEarlyAccess}
          isTask={isTask}
          payoutType={job.payoutType}
          payoutReward={job.payoutReward}
          onApplySuccess={onApply}
        />
      </div>

      {/* Floating Action Bar at Bottom of Card */}
      <div className="sticky bottom-4 z-20 mt-6 p-3 sm:p-4 rounded-xl bg-neutral-900/95 dark:bg-neutral-950/95 text-white backdrop-blur-md shadow-2xl flex flex-wrap items-center justify-between gap-3 border border-neutral-800">
        <div className="hidden sm:flex flex-col">
          <span className="text-xs font-bold text-neutral-300 truncate max-w-[260px]">
            {job.title}
          </span>
          <span className="text-[11px] text-neutral-400">
            at {job.company} • {salaryText}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
          <GatedApplyAction
            jobId={job.id}
            jobSlug={job.slug}
            jobTitle={job.title}
            company={job.company}
            location={job.location}
            salaryText={salaryText}
            applyUrl={job.applyUrl}
            variant="floating"
            isEarlyAccess={isEarlyAccess}
            isTask={isTask}
            payoutType={job.payoutType}
            payoutReward={job.payoutReward}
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
      {isGovJob && (
        <GovernmentEasyApplyModal
          job={job}
          isOpen={showGovModal}
          onClose={() => setShowGovModal(false)}
        />
      )}
    </div>
  );
}
