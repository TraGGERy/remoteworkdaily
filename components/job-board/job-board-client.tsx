"use client";

import React, { useState, useMemo, useTransition, useEffect, useRef, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { Job, FilterState } from "@/lib/types";
import { ROLE_CATEGORIES, normalizeCategoryIds } from "@/lib/constants";
import { filterJobs, isPostedTodayUtcOrRecent } from "@/lib/filter-jobs";
import { SuggestedFilters } from "./suggested-filters";
import { FilterBar } from "./filter-bar";
import { JobTable } from "./job-table";
import { CandidateOnboardingModal } from "./candidate-onboarding-modal";
import { useSubscription } from "@/components/auth/subscription-context";
import {
  hasAnySavedPreferences,
  normalizePreferredLocation,
  type UserJobPreferences,
} from "@/lib/user-preferences";
import { Check, Lock, RotateCcw, Save, SlidersHorizontal, Sparkles, X } from "lucide-react";

const emptySubscribe = () => () => {};

interface JobBoardClientProps {
  initialJobs: Job[];
  initialTotalCount?: number;
  initialCategory?: string;
  initialTag?: string;
  initialLocation?: string;
  initialWorldwideOnly?: boolean;
  initialQuery?: string;
  initialCompany?: string;
  showPreferencesBar?: boolean;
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
  showPreferencesBar = false,
}: JobBoardClientProps) {
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const {
    isSignedIn,
    hasActiveSubscription,
    openUpgradeModal,
    selectedCategories,
    userPreferences,
    updateUserPreferences,
  } = useSubscription();
  const hasManualFilterChangeRef = useRef(false);
  const [isPrefsEditorOpen, setIsPrefsEditorOpen] = useState(false);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);
  const [prefsSavedNotice, setPrefsSavedNotice] = useState(false);
  const [draftPrefs, setDraftPrefs] = useState<UserJobPreferences>(userPreferences);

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

  // Effective saved preferences (merges legacy selectedCategories with full userPreferences)
  const effectiveSavedPreferences = useMemo<UserJobPreferences>(() => {
    const mergedCategories =
      userPreferences.selectedCategories.length > 0
        ? userPreferences.selectedCategories
        : selectedCategories;
    return {
      ...userPreferences,
      selectedCategories: mergedCategories,
    };
  }, [userPreferences, selectedCategories]);

  // Apply user's saved job preferences (from onboarding / dashboard / /jobs-board) on main board when no explicit URL filter is present
  useEffect(() => {
    const hasExplicitRouteContext = Boolean(
      initialCategory ||
        initialTag ||
        initialLocation ||
        initialCompany ||
        initialQuery ||
        searchParams.get("categories") ||
        searchParams.get("category") ||
        searchParams.get("location") ||
        searchParams.get("workplace") ||
        searchParams.get("salary") ||
        searchParams.get("experience") ||
        searchParams.get("search")
    );
    if (
      !isSignedIn ||
      hasExplicitRouteContext ||
      hasManualFilterChangeRef.current ||
      !hasAnySavedPreferences(effectiveSavedPreferences)
    ) {
      return;
    }

    setFilters((prev) => ({
      ...prev,
      categories: effectiveSavedPreferences.selectedCategories,
      category:
        effectiveSavedPreferences.selectedCategories.length === 1
          ? effectiveSavedPreferences.selectedCategories[0]
          : "",
      workplaceType: effectiveSavedPreferences.workplaceType,
      minSalary: effectiveSavedPreferences.minSalary,
      location: effectiveSavedPreferences.preferredLocation,
      experienceLevel: effectiveSavedPreferences.experienceLevel,
    }));
  }, [
    isSignedIn,
    effectiveSavedPreferences,
    initialCategory,
    initialTag,
    initialLocation,
    initialCompany,
    initialQuery,
    searchParams,
  ]);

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
    hasManualFilterChangeRef.current = true;
    const nextFilters: FilterState = { ...filters, ...updates };
    if ("categories" in updates) {
      const normalized = normalizeCategoryIds(updates.categories || []);
      nextFilters.categories = normalized;
      nextFilters.category = normalized.length === 1 ? normalized[0] : "";
    } else if ("category" in updates) {
      const single = updates.category || "";
      const normalized = single && single !== "all" ? normalizeCategoryIds([single]) : [];
      nextFilters.category = single;
      nextFilters.categories = normalized;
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
    hasManualFilterChangeRef.current = true;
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

  const currentBoardAsPreferences = useMemo<UserJobPreferences>(() => ({
    selectedCategories: activeCategoryIds,
    minSalary: filters.minSalary || 0,
    preferredLocation: normalizePreferredLocation(filters.location),
    workplaceType: filters.workplaceType || "all",
    experienceLevel: filters.experienceLevel || "all",
  }), [
    activeCategoryIds,
    filters.minSalary,
    filters.location,
    filters.workplaceType,
    filters.experienceLevel,
  ]);

  const hasSavedPrefs = hasAnySavedPreferences(effectiveSavedPreferences);

  const filtersMatchSavedPrefs = useMemo(() => {
    const aCats = [...currentBoardAsPreferences.selectedCategories].sort().join(",");
    const bCats = [...effectiveSavedPreferences.selectedCategories].sort().join(",");
    return (
      aCats === bCats &&
      currentBoardAsPreferences.minSalary === effectiveSavedPreferences.minSalary &&
      currentBoardAsPreferences.preferredLocation.toLowerCase() ===
        effectiveSavedPreferences.preferredLocation.toLowerCase() &&
      currentBoardAsPreferences.workplaceType === effectiveSavedPreferences.workplaceType &&
      currentBoardAsPreferences.experienceLevel === effectiveSavedPreferences.experienceLevel
    );
  }, [currentBoardAsPreferences, effectiveSavedPreferences]);

  const hasActivePreferenceFilters = hasAnySavedPreferences(currentBoardAsPreferences);

  const handleOpenPrefsEditor = () => {
    setDraftPrefs({ ...currentBoardAsPreferences });
    setIsPrefsEditorOpen((open) => !open);
  };

  const handleApplySavedPreferences = () => {
    updateFilters({
      categories: effectiveSavedPreferences.selectedCategories,
      category:
        effectiveSavedPreferences.selectedCategories.length === 1
          ? effectiveSavedPreferences.selectedCategories[0]
          : "",
      workplaceType: effectiveSavedPreferences.workplaceType,
      minSalary: effectiveSavedPreferences.minSalary,
      location: effectiveSavedPreferences.preferredLocation,
      experienceLevel: effectiveSavedPreferences.experienceLevel,
    });
  };

  const handleSavePreferences = async (prefsToSave: UserJobPreferences) => {
    setIsSavingPrefs(true);
    try {
      await updateUserPreferences(prefsToSave);
      updateFilters({
        categories: prefsToSave.selectedCategories,
        category:
          prefsToSave.selectedCategories.length === 1 ? prefsToSave.selectedCategories[0] : "",
        workplaceType: prefsToSave.workplaceType,
        minSalary: prefsToSave.minSalary,
        location: prefsToSave.preferredLocation,
        experienceLevel: prefsToSave.experienceLevel,
      });
      setIsPrefsEditorOpen(false);
      setPrefsSavedNotice(true);
      setTimeout(() => setPrefsSavedNotice(false), 3000);
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const handleToggleDraftCategory = (categoryId: string) => {
    setDraftPrefs((prev) => {
      const exists = prev.selectedCategories.includes(categoryId);
      const nextCats = exists
        ? prev.selectedCategories.filter((id) => id !== categoryId)
        : [...prev.selectedCategories, categoryId];
      return { ...prev, selectedCategories: nextCats };
    });
  };

  const displayedTotalResults = isInitialFilterState && typeof initialTotalCount === "number"
    ? initialTotalCount
    : (totalCount ?? filteredJobs.length);

  const showSignedInPreferencesUI = mounted && isSignedIn && showPreferencesBar;

  return (
    <div className="w-full">
      {/* First-Time Visitor CRO Onboarding Experience */}
      <CandidateOnboardingModal
        onSelectCategory={(cat) => updateFilters({ category: cat, categories: cat ? [cat] : [] })}
        onOpenUpgradeModal={openUpgradeModal}
      />

      {/* Signed-In Personalized Preferences Bar & Inline Editor */}
      {showSignedInPreferencesUI && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-2 pb-1">
          <div className="rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 px-3.5 py-2.5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 min-w-0 text-xs">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-neutral-900 dark:text-white shrink-0">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF4742]" />
                  <span>
                    {hasSavedPrefs && filtersMatchSavedPrefs
                      ? "Matched to your preferences"
                      : hasActivePreferenceFilters
                      ? "Custom filter view"
                      : "Showing all remote jobs"}
                  </span>
                </span>

                {prefsSavedNotice && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 font-bold text-[11px]">
                    <Check className="w-3 h-3" />
                    <span>Preferences saved</span>
                  </span>
                )}

                {hasActivePreferenceFilters && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {currentBoardAsPreferences.selectedCategories.slice(0, 3).map((catId) => {
                      const cat = ROLE_CATEGORIES.find((c) => c.id === catId);
                      return (
                        <span
                          key={catId}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-950/40 text-[#FF4742] border border-red-200/70 dark:border-red-900/50 text-[11px] font-bold"
                        >
                          {cat ? `${cat.icon} ${cat.label}` : catId}
                        </span>
                      );
                    })}
                    {currentBoardAsPreferences.selectedCategories.length > 3 && (
                      <span className="text-[11px] font-bold text-neutral-500">
                        +{currentBoardAsPreferences.selectedCategories.length - 3} more
                      </span>
                    )}
                    {currentBoardAsPreferences.workplaceType !== "all" && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[11px] font-semibold capitalize">
                        {currentBoardAsPreferences.workplaceType}
                      </span>
                    )}
                    {currentBoardAsPreferences.minSalary > 0 && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[11px] font-semibold">
                        ${Math.round(currentBoardAsPreferences.minSalary / 1000)}k+
                      </span>
                    )}
                    {currentBoardAsPreferences.preferredLocation && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[11px] font-semibold">
                        {currentBoardAsPreferences.preferredLocation}
                      </span>
                    )}
                    {currentBoardAsPreferences.experienceLevel !== "all" && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-[11px] font-semibold capitalize">
                        {currentBoardAsPreferences.experienceLevel} level
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {!filtersMatchSavedPrefs && (
                  <button
                    type="button"
                    disabled={isSavingPrefs}
                    onClick={() => handleSavePreferences(currentBoardAsPreferences)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FF4742] hover:bg-[#e03a35] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSavingPrefs ? "Saving..." : "Save as my preferences"}</span>
                  </button>
                )}

                {hasSavedPrefs && !filtersMatchSavedPrefs && (
                  <button
                    type="button"
                    onClick={handleApplySavedPreferences}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 hover:border-[#FF4742] text-xs font-bold transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>My Preferences</span>
                  </button>
                )}

                {hasActivePreferenceFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <span>Show All Jobs</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleOpenPrefsEditor}
                  aria-expanded={isPrefsEditorOpen}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-neutral-800 dark:text-neutral-200 hover:border-[#FF4742] hover:text-[#FF4742] text-xs font-bold transition-colors cursor-pointer"
                >
                  {isPrefsEditorOpen ? <X className="w-3.5 h-3.5" /> : <SlidersHorizontal className="w-3.5 h-3.5" />}
                  <span>{isPrefsEditorOpen ? "Close" : "Change Preferences"}</span>
                </button>
              </div>
            </div>

            {/* Expandable Inline Preferences Editor */}
            {isPrefsEditorOpen && (
              <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-neutral-800 dark:text-neutral-200">
                      Job Categories
                    </span>
                    {draftPrefs.selectedCategories.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setDraftPrefs((prev) => ({ ...prev, selectedCategories: [] }))}
                        className="text-[11px] font-bold text-[#FF4742] hover:underline cursor-pointer"
                      >
                        Clear categories
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {ROLE_CATEGORIES.filter((c) => c.id !== "all").map((cat) => {
                      const isSelected = draftPrefs.selectedCategories.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handleToggleDraftCategory(cat.id)}
                          aria-pressed={isSelected}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                            isSelected
                              ? "bg-[#FF4742] text-white border-[#FF4742]"
                              : "bg-neutral-50 dark:bg-neutral-950 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-800 hover:border-[#FF4742]/60"
                          }`}
                        >
                          <span>{cat.icon}</span>
                          <span>{cat.label}</span>
                          {isSelected && <Check className="w-3 h-3" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="pref-workplace" className="block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                      Workplace
                    </label>
                    <select
                      id="pref-workplace"
                      value={draftPrefs.workplaceType}
                      onChange={(e) =>
                        setDraftPrefs((prev) => ({
                          ...prev,
                          workplaceType: e.target.value as UserJobPreferences["workplaceType"],
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs font-medium text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-[#FF4742]"
                    >
                      <option value="all">All Workplaces</option>
                      <option value="remote">Remote Only</option>
                      <option value="hybrid">Hybrid</option>
                      <option value="on-site">On-Site</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pref-salary" className="block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                      Minimum Salary
                    </label>
                    <select
                      id="pref-salary"
                      value={String(draftPrefs.minSalary || 0)}
                      onChange={(e) =>
                        setDraftPrefs((prev) => ({
                          ...prev,
                          minSalary: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs font-medium text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-[#FF4742]"
                    >
                      <option value="0">Any Salary</option>
                      <option value="30000">$30,000+ / yr</option>
                      <option value="50000">$50,000+ / yr</option>
                      <option value="60000">$60,000+ / yr</option>
                      <option value="80000">$80,000+ / yr</option>
                      <option value="90000">$90,000+ / yr</option>
                      <option value="100000">$100,000+ / yr</option>
                      <option value="120000">$120,000+ / yr</option>
                      <option value="150000">$150,000+ / yr</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pref-experience" className="block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                      Experience Level
                    </label>
                    <select
                      id="pref-experience"
                      value={draftPrefs.experienceLevel}
                      onChange={(e) =>
                        setDraftPrefs((prev) => ({
                          ...prev,
                          experienceLevel: e.target.value as UserJobPreferences["experienceLevel"],
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs font-medium text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-[#FF4742]"
                    >
                      <option value="all">Any Level</option>
                      <option value="entry">Entry-Level / Junior</option>
                      <option value="mid">Mid-Level</option>
                      <option value="senior">Senior / Lead</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pref-location" className="block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                      Preferred Location
                    </label>
                    <input
                      id="pref-location"
                      type="text"
                      value={draftPrefs.preferredLocation}
                      onChange={(e) =>
                        setDraftPrefs((prev) => ({
                          ...prev,
                          preferredLocation: e.target.value,
                        }))
                      }
                      placeholder="Any location (e.g. US, Europe)"
                      className="w-full h-9 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs font-medium text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 focus:outline-none focus:border-[#FF4742]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isSavingPrefs}
                    onClick={() =>
                      handleSavePreferences({
                        selectedCategories: [],
                        minSalary: 0,
                        preferredLocation: "",
                        workplaceType: "all",
                        experienceLevel: "all",
                      })
                    }
                    className="text-xs font-semibold text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                  >
                    Clear saved preferences
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsPrefsEditorOpen(false)}
                      className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isSavingPrefs}
                      onClick={() => handleSavePreferences(draftPrefs)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#FF4742] hover:bg-[#e03a35] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isSavingPrefs ? "Saving..." : "Save & Apply Preferences"}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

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
                <option value="30000">$30,000+ / yr</option>
                <option value="50000">$50,000+ / yr</option>
                <option value="60000">$60,000+ / yr</option>
                <option value="80000">$80,000+ / yr</option>
                <option value="90000">$90,000+ / yr</option>
                <option value="100000">$100,000+ / yr</option>
                <option value="120000">$120,000+ / yr</option>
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
