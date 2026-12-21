import { Job } from "./types";
import { isTrueWorldwideJob } from "./utils";

const CLINICAL_DILUTION_RE =
  /\b(registered nurse|rn\b|lpn\b|lvn\b|physician|dentist|dental hygienist|pharmacist|physical therapist|occupational therapist|phlebotomist|sonographer|radiologic|surgical tech|clinical nurse|anesthesiologist|hospitalist|inpatient|bedside)\b/i;

const DIGITAL_REMOTE_CATEGORIES = new Set([
  "dev",
  "design",
  "marketing",
  "sales",
  "support",
  "ops",
  "finance",
  "exec",
  "product",
  "data",
]);

const DIRECT_ATS_RE =
  /(greenhouse\.io|lever\.co|ashbyhq\.com|workable\.com|breezy\.hr|recruitee\.com|smartrecruiters\.com|bamboohr\.com|applytojob\.com|rippling\.com)/i;

export interface JobQualityAssessment {
  score: number; // 0 - 100
  isDigitalRemote: boolean;
  isClinicalDilution: boolean;
  isGhostRisk: boolean;
  isDirectAts: boolean;
  isWorldwide: boolean;
  tier: "verified_gold" | "high" | "standard" | "low";
}

export function scoreRemoteJobQuality(job: Job, nowMs: number = Date.now()): JobQualityAssessment {
  const title = job.title || "";
  const category = (job.category || "").toLowerCase();
  const applyUrl = job.applyUrl || "";

  const isClinicalDilution =
    category === "medical" || CLINICAL_DILUTION_RE.test(title);
  const isDigitalRemote =
    !isClinicalDilution &&
    job.workplaceType !== "on-site" &&
    (DIGITAL_REMOTE_CATEGORIES.has(category) ||
      /\b(engineer|developer|designer|support|assistant|marketing|product|analyst|manager|writer|sales|operations|coordinator|specialist|customer)\b/i.test(
        title
      ));

  const postedMs = job.postedAt ? new Date(job.postedAt).getTime() : NaN;
  const ageDays = Number.isFinite(postedMs)
    ? Math.max(0, (nowMs - postedMs) / (1000 * 60 * 60 * 24))
    : 30;

  const isGhostRisk = ageDays > 14;
  const isDirectAts = DIRECT_ATS_RE.test(applyUrl) || Boolean(job.verified);
  const isWorldwide = isTrueWorldwideJob(
    job.location,
    job.workArrangement,
    job.workplaceType
  );

  let score = 50;

  // Freshness (+/- 25)
  if (ageDays <= 1) score += 25;
  else if (ageDays <= 3) score += 18;
  else if (ageDays <= 7) score += 10;
  else if (ageDays > 14) score -= 25;

  // Digital remote fit (+/- 20)
  if (isDigitalRemote) score += 15;
  if (isClinicalDilution) score -= 30;
  if (job.workplaceType === "on-site") score -= 20;

  // Transparent pay (+10)
  if ((job.salaryMin && job.salaryMin > 0) || (job.salaryMax && job.salaryMax > 0)) {
    score += 10;
  }

  // Direct ATS / Verified (+10)
  if (isDirectAts) score += 10;

  // Worldwide eligibility (+5)
  if (isWorldwide) score += 5;

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const tier: JobQualityAssessment["tier"] =
    clamped >= 85
      ? "verified_gold"
      : clamped >= 70
      ? "high"
      : clamped >= 45
      ? "standard"
      : "low";

  return {
    score: clamped,
    isDigitalRemote,
    isClinicalDilution,
    isGhostRisk,
    isDirectAts,
    isWorldwide,
    tier,
  };
}

export function selectTopQualityDigitalJobs(jobs: Job[], limit: number = 10): Job[] {
  const nowMs = Date.now();
  return [...jobs]
    .map((job) => ({ job, quality: scoreRemoteJobQuality(job, nowMs) }))
    .filter((item) => !item.quality.isClinicalDilution)
    .sort((a, b) => b.quality.score - a.quality.score)
    .slice(0, limit)
    .map((item) => item.job);
}
