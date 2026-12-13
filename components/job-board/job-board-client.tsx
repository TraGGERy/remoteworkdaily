"use client";

import React, { useState, useMemo, useTransition, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Job, FilterState } from "@/lib/types";
import { ROLE_CATEGORIES, normalizeCategoryIds } from "@/lib/constants";
import { filterJobs, isPostedTodayUtcOrRecent } from "@/lib/filter-jobs";
import { SuggestedFilters } from "./suggested-filters";
import { FilterBar } from "./filter-bar";
import { JobTable } from "./job-table";
import { CandidateOnboardingModal } from "./candidate-onboarding-modal";
import { useSubscription } from "@/components/auth/subscription-context";
import { Check, Lock, Sparkles } from "lucide-react";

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
  const { hasActiveSubscription, openUpgradeModal, selectedCategories } = useSubscription();
  const hasManualCategoryChangeRef = useRef(false);
  const hasAppliedSavedCategoriesRef = useRef(false);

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

  const initialCategoryList = useMemo(() => {
    const fromCategories = searchParams.get("categories");
    if (fromCategories) {
      return normalizeCategoryIds(fromCategories.split(","));
    }
    const single = initialCategory || searchParams.get("category") || "";
    return single && single !== "all" ? normalizeCategoryIds([single]) : [];
  }, [initialCategory, searchParams]);

  const [filters, setFilters] = useState<FilterState>(() => ({
    query: initialQuery || searchParams.get("search") || "",
    company: initialCompany || searchParams.get("company") || "",
    location: initialLocation || searchParams.get("location") || "",
    category: initialCategoryList.length === 1 ? initialCategoryList[0] : initialCategory || searchParams.get("category") || "",
    categories: initialCategoryList,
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
  }));

  // Apply user's saved category preferences (from onboarding / dashboard / localStorage) on main board when no explicit URL filter is present
  useEffect(() => {
    const hasExplicitRouteContext = Boolean(
      initialCategory ||
        initialTag ||
        initialLocation ||
        initialCompany ||
        initialQuery ||
        searchParams.get("categories") ||
        searchParams.get("category")
    );
    if (
      hasExplicitRouteContext ||
      hasManualCategoryChangeRef.current ||
      hasAppliedSavedCategoriesRef.current ||
      selectedCategories.length === 0
    ) {
      return;
    }
    hasAppliedSavedCategoriesRef.current = true;
    setFilters((prev) => ({
      ...prev,
      categories: selectedCategories,
      category: selectedCategories.length === 1 ? selectedCategories[0] : "",
    }));
  }, [selectedCategories, initialCategory, initialTag, initialLocation, initialCompany, initialQuery, searchParams]);

  // Track if current filters differ from initial landing state
  const isInitialFilterState = useMemo(() => {
    const expectedCats = initialCategory ? normalizeCategoryIds([initialCategory]) : [];
    const currentCats = filters.categories || [];
    const catsMatch =
      currentCats.length === expectedCats.length &&
      currentCats.every((c, idx) => c === expectedCats[idx]);

    return (
      (filters.query || "") === (initialQuery || "") &&
      (filters.company || "") === (initialCompany || "") &&
      (filters.location || "") === (initialLocation || "") &&
      (filters.category || "") === (initialCategory || "") &&
      catsMatch &&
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

  // High-performance on-demand search & filtering; always hydrate unmasked jobs when hasActiveSubscription is true
  useEffect(() => {
    if (isInitialFilterState && !hasActiveSubscription) {
      setJobs((prev) => (prev === initialJobs ? prev : initialJobs));
      if (typeof initialTotalCount === "number") {
        setTotalCount(initialTotalCount);
      }
      return;
    }

    let isCancelled = false;
    const delayMs = isInitialFilterState && hasActiveSubscription ? 0 : 250;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        if (filters.query) params.set("search", filters.query);
        if (filters.company) params.set("company", filters.company);
        if (filters.location) params.set("location", filters.location);
        if (filters.categories && filters.categories.length > 0) {
          params.set("categories", filters.categories.join(","));
        } else if (filters.category && filters.category !== "all") {
          params.set("category", filters.category);
        }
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

        const res = await fetch(`/api/jobs?${params.toString()}`, {
          credentials: "include",
        });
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
    }, delayMs);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [filters, isInitialFilterState, initialJobs, initialTotalCount, hasActiveSubscription]);

  const updateFilters = (updates: Partial<FilterState>) => {
    const nextFilters: FilterState = { ...filters, ...updates };
    if ("categories" in updates) {
      const normalized = normalizeCategoryIds(updates.categories || []);
      nextFilters.categories = normalized;
      nextFilters.category = normalized.length === 1 ? normalized[0] : "";
      hasManualCategoryChangeRef.current = true;
    } else if ("category" in updates) {
      const single = updates.category || "";
      const normalized = single && single !== "all" ? normalizeCategoryIds([single]) : [];
      nextFilters.category = single;
      nextFilters.categories = normalized;
      hasManualCategoryChangeRef.current = true;
    }
    setFilters(nextFilters);

    // Update URL query parameters without reloading
    startTransition(() => {
      const params = new URLSearchParams();
      if (nextFilters.query) params.set("search", nextFilters.query);
      if (nextFilters.location) params.set("location", nextFilters.location);
      if (nextFilters.categories && nextFilters.categories.length > 0) {
        params.set("categories", nextFilters.categories.join(","));
      } else if (nextFilters.category && nextFilters.category !== "all") {
        params.set("category", nextFilters.category);
      }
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
      const basePath = typeof window !== "undefined" ? window.location.pathname : "/";
      const targetUrl = qs ? `${basePath}?${qs}` : basePath;
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", targetUrl);
      }
    });
  };

  const handleToggleCategory = (categoryId: string) => {
    if (!categoryId || categoryId === "all") {
      updateFilters({ category: "", categories: [] });
      return;
    }
    const current = filters.categories || [];
    const exists = current.includes(categoryId);
    const next = exists ? current.filter((id) => id !== categoryId) : [...current, categoryId];
    updateFilters({ categories: next });
  };

  const handleResetFilters = () => {
    hasManualCategoryChangeRef.current = true;
    updateFilters({
      query: "",
      location: "",
      category: "",
      categories: [],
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
      const res = await fetch(`/api/jobs?refresh=true&limit=100&_t=${Date.now()}`, {
        credentials: "include",
      });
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

  const todayJobsCount = useMemo(() => {
    return filteredJobs.filter((j) => isPostedTodayUtcOrRecent(j.postedAt)).length;
  }, [filteredJobs]);

  const activeCategoryIds = useMemo(() => {
    if (filters.categories && filters.categories.length > 0) return filters.categories;
    if (filters.category && filters.category !== "all") return [filters.category];
    return [];
  }, [filters.categories, filters.category]);

  const displayedTotalResults = isInitialFilterState && typeof initialTotalCount === "number"
    ? initialTotalCount
    : (totalCount ?? filteredJobs.length);

  return (
    <div className="w-full">
      {/* First-Time Visitor CRO Onboarding Experience */}
      <CandidateOnboardingModal
        onSelectCategory={(cat) => updateFilters({ category: cat, categories: cat ? [cat] : [] })}
        onOpenUpgradeModal={openUpgradeModal}
      />

      {/* Category Dropdown + Interactive Multi-Select Category Chips & Latest Today Freshness Cue */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 pb-2 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SuggestedFilters
            activeCategory={filters.category}
            selectedCategories={activeCategoryIds}
            onSelectCategory={(cat) => updateFilters({ category: cat })}
          />

          <button
            type="button"
            onClick={() =>
              updateFilters({
                sortBy: "date",
                freshness: filters.freshness === "24h" ? "all" : "24h",
              })
            }
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border transition-all cursor-pointer shrink-0 ${
              filters.freshness === "24h"
                ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:border-emerald-400"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {todayJobsCount > 0
                ? `${todayJobsCount} Latest Today (Newest First)`
                : "Latest Today First"}
            </span>
          </button>
        </div>

        {/* Interactive Multi-Select Category Chip Strip (for both logged-out and signed-in users) */}
        <div
          aria-label="Filter by job categories"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
        >
          {ROLE_CATEGORIES.filter((c) => c.id !== "all").map((cat) => {
            const isSelected = activeCategoryIds.includes(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleToggleCategory(cat.id)}
                aria-pressed={isSelected}
                data-category-chip={cat.id}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all shrink-0 cursor-pointer ${
                  isSelected
                    ? "bg-[#FF4742] text-white border-[#FF4742] shadow-xs"
                    : "bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-800 hover:border-[#FF4742]/60"
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.label}</span>
                {isSelected && <Check className="w-3 h-3 shrink-0" />}
              </button>
            );
          })}
          {activeCategoryIds.length > 0 && (
            <button
              type="button"
              onClick={() => handleToggleCategory("all")}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-bold text-[#FF4742] hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear ({activeCategoryIds.length})
            </button>
          )}
        </div>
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
          <div className="min-w-0 space-y-3">
            {!hasActiveSubscription && (
              <div className="p-3.5 sm:p-4 rounded-xl bg-gradient-to-r from-amber-50 via-white to-red-50/70 dark:from-neutral-900 dark:via-neutral-900 dark:to-red-950/20 border border-amber-300/70 dark:border-amber-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs sm:text-sm text-neutral-800 dark:text-neutral-200">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-[#FF4742] flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <span>
                    <strong className="font-black">Company names &amp; direct ATS links are blurred</strong> in Free Preview.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={openUpgradeModal}
                  data-ml-goal="pricing_cta"
                  className="px-4 py-2 rounded-xl bg-[#FF4742] hover:bg-[#e03a35] text-white text-xs font-black shadow-sm shrink-0 cursor-pointer transition-colors"
                >
                  Unlock All Companies (From $3.99/wk)
                </button>
              </div>
            )}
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
