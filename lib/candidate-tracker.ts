"use client";

export type ApplicationStatus = "saved" | "applied" | "interviewing" | "offer" | "rejected";

export interface TrackedJob {
  jobId: string;
  slug?: string;
  title: string;
  company: string;
  location?: string;
  salaryText?: string;
  applyUrl: string;
  status: ApplicationStatus;
  bookmarked?: boolean;
  savedAt: string;
  appliedAt?: string;
  updatedAt: string;
  notes?: string;
}

export interface TrackJobInput {
  jobId: string;
  slug?: string;
  title: string;
  company: string;
  location?: string;
  salaryText?: string;
  applyUrl: string;
}

const STORAGE_KEY = "rwd_candidate_job_tracker_v1";
export const TRACKER_UPDATED_EVENT = "rwd-tracker-updated";

function notifyUpdate(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(TRACKER_UPDATED_EVENT));
  }
}

export function getTrackedJobs(): TrackedJob[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is TrackedJob => Boolean(item && typeof item.jobId === "string"))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  } catch {
    return [];
  }
}

function saveTrackedJobs(items: TrackedJob[]): TrackedJob[] {
  if (typeof window === "undefined") return items;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
  notifyUpdate();
  return items;
}

export function getTrackedJob(jobId: string): TrackedJob | undefined {
  return getTrackedJobs().find((j) => j.jobId === jobId);
}

export function isJobSaved(jobId: string): boolean {
  const existing = getTrackedJob(jobId);
  if (!existing) return false;
  return existing.bookmarked !== false;
}

export function toggleSaveJob(input: TrackJobInput): { saved: boolean; items: TrackedJob[] } {
  const items = getTrackedJobs();
  const idx = items.findIndex((j) => j.jobId === input.jobId);
  const now = new Date().toISOString();

  if (idx >= 0) {
    const current = items[idx];
    const currentlyBookmarked = current.bookmarked !== false;

    if (currentlyBookmarked) {
      // Unbookmarking: remove if only "saved", otherwise keep application history with bookmarked=false
      if (current.status === "saved") {
        const next = items.filter((j) => j.jobId !== input.jobId);
        return { saved: false, items: saveTrackedJobs(next) };
      }
      const next = [...items];
      next[idx] = { ...current, bookmarked: false, updatedAt: now };
      return { saved: false, items: saveTrackedJobs(next) };
    } else {
      const next = [...items];
      next[idx] = { ...current, bookmarked: true, updatedAt: now };
      return { saved: true, items: saveTrackedJobs(next) };
    }
  }

  const entry: TrackedJob = {
    jobId: input.jobId,
    slug: input.slug,
    title: input.title,
    company: input.company,
    location: input.location,
    salaryText: input.salaryText,
    applyUrl: input.applyUrl,
    status: "saved",
    bookmarked: true,
    savedAt: now,
    updatedAt: now,
  };

  return { saved: true, items: saveTrackedJobs([entry, ...items]) };
}

export function recordJobApplication(input: TrackJobInput): TrackedJob[] {
  const items = getTrackedJobs();
  const idx = items.findIndex((j) => j.jobId === input.jobId);
  const now = new Date().toISOString();

  if (idx >= 0) {
    const current = items[idx];
    const nextStatus: ApplicationStatus =
      current.status === "interviewing" || current.status === "offer"
        ? current.status
        : "applied";
    const next = [...items];
    next[idx] = {
      ...current,
      slug: input.slug || current.slug,
      title: input.title || current.title,
      company: input.company || current.company,
      location: input.location || current.location,
      salaryText: input.salaryText || current.salaryText,
      applyUrl: input.applyUrl || current.applyUrl,
      status: nextStatus,
      appliedAt: current.appliedAt || now,
      updatedAt: now,
    };
    return saveTrackedJobs(next);
  }

  const entry: TrackedJob = {
    jobId: input.jobId,
    slug: input.slug,
    title: input.title,
    company: input.company,
    location: input.location,
    salaryText: input.salaryText,
    applyUrl: input.applyUrl,
    status: "applied",
    bookmarked: false,
    savedAt: now,
    appliedAt: now,
    updatedAt: now,
  };

  return saveTrackedJobs([entry, ...items]);
}

export function updateJobStatus(jobId: string, status: ApplicationStatus): TrackedJob[] {
  const items = getTrackedJobs();
  const now = new Date().toISOString();
  const next = items.map((item) => {
    if (item.jobId !== jobId) return item;
    return {
      ...item,
      status,
      appliedAt:
        status === "applied" || status === "interviewing" || status === "offer"
          ? item.appliedAt || now
          : item.appliedAt,
      updatedAt: now,
    };
  });
  return saveTrackedJobs(next);
}

export function updateJobNotes(jobId: string, notes: string): TrackedJob[] {
  const items = getTrackedJobs();
  const now = new Date().toISOString();
  const next = items.map((item) =>
    item.jobId === jobId ? { ...item, notes, updatedAt: now } : item
  );
  return saveTrackedJobs(next);
}

export function removeTrackedJob(jobId: string): TrackedJob[] {
  const items = getTrackedJobs().filter((item) => item.jobId !== jobId);
  return saveTrackedJobs(items);
}
