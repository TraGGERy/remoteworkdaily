"use client";

import React, { useState, useMemo, useTransition, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Job, FilterState } from "@/lib/types";
import { ROLE_CATEGORIES } from "@/lib/constants";
import { filterJobs } from "@/lib/filter-jobs";
import { SuggestedFilters } from "./suggested-filters";
import { FilterBar } from "./filter-bar";
import { JobTable } from "./job-table";
import { CandidateOnboardingModal } from "./candidate-onboarding-modal";
import { useSubscription } from "@/components/auth/subscription-context";

interface JobBoardClientProps {
  initialJobs: Job[];
  initialTotalCount?: number;
  initialCategory?: string;
  initialTag?: string;
  initialLocation?: string;
  initialWorldwideOnly?: boolean;
  initialQuery?: string;
  initialCompany?: string;
}

export function JobBoardClient({
  initialJobs,
  initialTotalCount,
  initialCategory = "",
  initialTag = "",
  initialLocation = "",
  initialWorldwideOnly,
  initialQuery = "",
  initialCompany = "",
}: JobBoardClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const { openUpgradeModal } = useSubscription();

  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [totalCount, setTotalCount] = useState<number | null>(initialTotalCount ?? null);
  const [prevInitialJobs, setPrevInitialJobs] = useState(initialJobs);
  if (initialJobs !== prevInitialJobs) {
    setPrevInitialJobs(initialJobs);
    if (initialJobs && initialJobs.length > 0) {
      setJobs(initialJobs);
    }
  }
  const [isSyncing, setIsSyncing] = useState(false);

  const [filters, setFilters] = useState<FilterState>({
    query: initialQuery || searchParams.get("search") || "",
    company: initialCompany || searchParams.get("company") || "",
    location: initialLocation || searchParams.get("location") || "",
    category: initialCategory || searchParams.get("category") || "",
    workplaceType: (searchParams.get("workplace") as FilterState["workplaceType"]) || "all",
    minSalary: Number(searchParams.get("salary")) || 0,
    benefits: searchParams.get("benefits") ? searchParams.get("benefits")!.split(",") : [],
    tags: initialTag ? [initialTag] : searchParams.get("tags") ? searchParams.get("tags")!.split(",") : [],
    sortBy: (searchParams.get("sort") as FilterState["sortBy"]) || "default",
    freshness: (searchParams.get("freshness") as FilterState["freshness"]) || "all",
    experienceLevel: (searchParams.get("experience") as FilterState["experienceLevel"]) || "all",
    directAtsOnly: searchParams.get("direct") === "true",
    transparentPayOnly: searchParams.get("transparent") === "true",
    worldwideOnly: initialWorldwideOnly !== undefined ? initialWorldwideOnly : searchParams.get("worldwide") === "true",
    lowCompetitionOnly: searchParams.get("lowcomp") === "true",
    publicSectorOnly: searchParams.get("public_sector") === "true",
    sector: (searchParams.get("sector") as FilterState["sector"]) || "all",
    eligibility: (searchParams.get("eligibility") as FilterState["eligibility"]) || "all",
    languageReq: (searchParams.get("language_req") as FilterState["languageReq"]) || "all",
    deadlineUrgency: (searchParams.get("deadline") as FilterState["deadlineUrgency"]) || "all",
  });

  // Track if current filters differ from initial landing state
  const isInitialFilterState = useMemo(() => {
    return (
      (filters.query || "") === (initialQuery || "") &&
      (filters.company || "") === (initialCompany || "") &&
      (filters.location || "") === (initialLocation || "") &&
      (filters.category || "") === (initialCategory || "") &&
      filters.tags.join(",") === (initialTag || "") &&
      filters.workplaceType === "all" &&
      filters.minSalary === 0 &&
      filters.benefits.length === 0 &&
      filters.sortBy === "default" &&
      filters.freshness === "all" &&
      (!filters.experienceLevel || filters.experienceLevel === "all") &&
      !filters.directAtsOnly &&
      !filters.transparentPayOnly &&
      Boolean(filters.worldwideOnly) === Boolean(initialWorldwideOnly) &&
      !filters.lowCompetitionOnly &&
      !filters.publicSectorOnly &&
      filters.sector === "all" &&
      filters.eligibility === "all" &&
      filters.languageReq === "all" &&
      filters.deadlineUrgency === "all"
    );
  }, [filters, initialQuery, initialCompany, initialLocation, initialCategory, initialTag, initialWorldwideOnly]);

  // High-performance on-demand search & filtering without transferring the whole repository upfront
  useEffect(() => {
    if (isInitialFilterState) {
      setJobs((prev) => (prev === initialJobs ? prev : initialJobs));
      if (typeof initialTotalCount === "number") {
        setTotalCount(initialTotalCount);
      }
      return;
    }

    let isCancelled = false;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        if (filters.query) params.set("search", filters.query);
        if (filters.company) params.set("company", filters.company);
        if (filters.location) params.set("location", filters.location);
        if (filters.category && filters.category !== "all") params.set("category", filters.category);
        if (filters.workplaceType && filters.workplaceType !== "all") params.set("workplace", filters.workplaceType);
        if (filters.minSalary > 0) params.set("salary", String(filters.minSalary));
        if (filters.benefits.length > 0) params.set("benefits", filters.benefits.join(","));
        if (filters.tags.length > 0) params.set("tags", filters.tags.join(","));
        if (filters.sortBy && filters.sortBy !== "default") params.set("sort", filters.sortBy);
        if (filters.freshness && filters.freshness !== "all") params.set("freshness", filters.freshness);
        if (filters.experienceLevel && filters.experienceLevel !== "all") params.set("experience", filters.experienceLevel);
        if (filters.directAtsOnly) params.set("direct", "true");
        if (filters.transparentPayOnly) params.set("transparent", "true");
        if (filters.worldwideOnly) params.set("worldwide", "true");
        if (filters.lowCompetitionOnly) params.set("lowcomp", "true");
        if (filters.publicSectorOnly) params.set("public_sector", "true");
        if (filters.sector && filters.sector !== "all") params.set("sector", filters.sector);
        if (filters.eligibility && filters.eligibility !== "all") params.set("eligibility", filters.eligibility);
        if (filters.languageReq && filters.languageReq !== "all") params.set("language_req", filters.languageReq);
        if (filters.deadlineUrgency && filters.deadlineUrgency !== "all") params.set("deadline", filters.deadlineUrgency);
        params.set("limit", "100");

        const res = await fetch(`/api/jobs?${params.toString()}`);
        if (res.ok && !isCancelled) {
          const data = await res.json();
          if (Array.isArray(data.jobs)) {
            setJobs(data.jobs);
          }
          if (typeof data.count === "number") {
            setTotalCount(data.count);
          }
        }
      } catch (err) {
        console.warn("Filter fetch notice:", err);
      }
    }, 250);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [filters, isInitialFilterState, initialJobs, initialTotalCount]);

  const updateFilters = (updates: Partial<FilterState>) => {
    const nextFilters = { ...filters, ...updates };
    setFilters(nextFilters);

    // Update URL query parameters without reloading
    startTransition(() => {
      const params = new URLSearchParams();
      if (nextFilters.query) params.set("search", nextFilters.query);
      if (nextFilters.location) params.set("location", nextFilters.location);
      if (nextFilters.category && nextFilters.category !== "all") params.set("category", nextFilters.category);
      if (nextFilters.workplaceType && nextFilters.workplaceType !== "all") params.set("workplace", nextFilters.workplaceType);
      if (nextFilters.minSalary > 0) params.set("salary", String(nextFilters.minSalary));
      if (nextFilters.benefits.length > 0) params.set("benefits", nextFilters.benefits.join(","));
      if (nextFilters.tags.length > 0) params.set("tags", nextFilters.tags.join(","));
      if (nextFilters.sortBy && nextFilters.sortBy !== "default") params.set("sort", nextFilters.sortBy);
      if (nextFilters.freshness && nextFilters.freshness !== "all") params.set("freshness", nextFilters.freshness);
      if (nextFilters.experienceLevel && nextFilters.experienceLevel !== "all") params.set("experience", nextFilters.experienceLevel);
      if (nextFilters.directAtsOnly) params.set("direct", "true");
      if (nextFilters.transparentPayOnly) params.set("transparent", "true");
      if (nextFilters.worldwideOnly) params.set("worldwide", "true");
      if (nextFilters.lowCompetitionOnly) params.set("lowcomp", "true");
      if (nextFilters.publicSectorOnly) params.set("public_sector", "true");
      if (nextFilters.sector && nextFilters.sector !== "all") params.set("sector", nextFilters.sector);
      if (nextFilters.eligibility && nextFilters.eligibility !== "all") params.set("eligibility", nextFilters.eligibility);
      if (nextFilters.languageReq && nextFilters.languageReq !== "all") params.set("language_req", nextFilters.languageReq);
      if (nextFilters.deadlineUrgency && nextFilters.deadlineUrgency !== "all") params.set("deadline", nextFilters.deadlineUrgency);

      const qs = params.toString();
      const targetUrl = qs ? `/?${qs}` : "/";
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", targetUrl);
      }
    });
  };

  const handleResetFilters = () => {
    updateFilters({
      query: "",
      location: "",
      category: "",
      workplaceType: "all",
      minSalary: 0,
      benefits: [],
      tags: [],
      sortBy: "default",
      freshness: "all",
      experienceLevel: "all",
      directAtsOnly: false,
      transparentPayOnly: false,
      worldwideOnly: false,
      lowCompetitionOnly: false,
      publicSectorOnly: false,
      sector: "all",
      eligibility: "all",
      languageReq: "all",
      deadlineUrgency: "all",
    });
  };

  const handleTagClick = (tag: string) => {
    const exists = filters.tags.some((t) => t.toLowerCase() === tag.toLowerCase());
    const nextTags = exists
      ? filters.tags.filter((t) => t.toLowerCase() !== tag.toLowerCase())
      : [...filters.tags, tag];
    updateFilters({ tags: nextTags });
  };

  const handleRefreshJobs = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch(`/api/jobs?refresh=true&limit=100&_t=${Date.now()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.jobs && Array.isArray(data.jobs)) {
          setJobs(data.jobs);
        }
        if (typeof data.count === "number") {
          setTotalCount(data.count);
        }
      }
    } catch (err) {
      console.error("Job feed refresh failed:", err);
    } finally {
      setIsSyncing(false);
    }
  };

  const filteredJobs = useMemo(() => {
    return filterJobs(jobs, filters);
  }, [jobs, filters]);

  const displayedTotalResults = isInitialFilterState && typeof initialTotalCount === "number"
    ? initialTotalCount
    : (totalCount ?? filteredJobs.length);

  return (
    <div className="w-full">
      {/* First-Time Visitor CRO Onboarding Experience */}
      <CandidateOnboardingModal
        onSelectCategory={(cat) => updateFilters({ category: cat })}
        onOpenUpgradeModal={openUpgradeModal}
      />

      {/* Category Pills Bar */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 pb-2">
        <SuggestedFilters
          activeCategory={filters.category}
          onSelectCategory={(cat) => updateFilters({ category: cat })}
        />
      </div>

      {/* Sticky Filter Bar */}
      <FilterBar
        filters={filters}
        onUpdateFilters={updateFilters}
        onResetFilters={handleResetFilters}
        totalResults={displayedTotalResults}
      />

      {/* CareerHound-Style Two-Column Body: Left Filter Card + Right Results Column */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-3 pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
          {/* Left Filter Sidebar Card (Desktop) */}
          <aside className="hidden lg:block sticky top-20 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-neutral-900 dark:text-white">Filters</h2>
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-semibold text-[#FF4742] hover:underline"
              >
                Reset
              </button>
            </div>

            {/* Category */}
            <div className="space-y-1.5">
              <label htmlFor="sidebar-category" className="block text-xs font-bold text-neutral-800 dark:text-neutral-200">
                Category
              </label>
              <select
                id="sidebar-category"
                value={filters.category}
                onChange={(e) => updateFilters({ category: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-[#FF4742]"
              >
                {ROLE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.tag}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Country / Location */}
            <div className="space-y-1.5">
              <label htmlFor="sidebar-location" className="block text-xs font-bold text-neutral-800 dark:text-neutral-200">
                Country / Location
              </label>
              <input
                id="sidebar-location"
                type="text"
                value={filters.location}
                onChange={(e) => updateFilters({ location: e.target.value })}
                placeholder="Country or Worldwide..."
                className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 focus:outline-none focus:border-[#FF4742]"
              />
            </div>

            {/* Remote / Workplace */}
            <div className="space-y-1.5">
              <label htmlFor="sidebar-workplace" className="block text-xs font-bold text-neutral-800 dark:text-neutral-200">
                Remote
              </label>
              <select
                id="sidebar-workplace"
                value={filters.workplaceType || "all"}
                onChange={(e) => updateFilters({ workplaceType: e.target.value as FilterState["workplaceType"] })}
                className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-[#FF4742]"
              >
                <option value="all">All Workplaces</option>
                <option value="remote">Remote Only</option>
                <option value="hybrid">Hybrid</option>
                <option value="on-site">On-Site</option>
              </select>
            </div>

            {/* Salary */}
            <div className="space-y-1.5">
              <label htmlFor="sidebar-salary" className="block text-xs font-bold text-neutral-800 dark:text-neutral-200">
                Salary
              </label>
              <select
                id="sidebar-salary"
                value={String(filters.minSalary || 0)}
                onChange={(e) => updateFilters({ minSalary: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-[#FF4742]"
              >
                <option value="0">Any Salary</option>
                <option value="50000">$50,000+ / yr</option>
                <option value="80000">$80,000+ / yr</option>
                <option value="100000">$100,000+ / yr</option>
                <option value="150000">$150,000+ / yr</option>
              </select>
            </div>

            {/* Posted Date */}
            <div className="space-y-1.5">
              <label htmlFor="sidebar-date" className="block text-xs font-bold text-neutral-800 dark:text-neutral-200">
                Date
              </label>
              <select
                id="sidebar-date"
                value={filters.freshness || "all"}
                onChange={(e) => updateFilters({ freshness: e.target.value as FilterState["freshness"] })}
                className="w-full h-10 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-sm text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-[#FF4742]"
              >
                <option value="all">Any Time</option>
                <option value="24h">Last 24 hours</option>
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
              </select>
            </div>
          </aside>

          {/* Right Results Column */}
          <div className="min-w-0">
            <JobTable
              jobs={filteredJobs}
              onTagClick={handleTagClick}
              onResetFilters={handleResetFilters}
              onRefreshJobs={handleRefreshJobs}
              isSyncing={isSyncing}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
