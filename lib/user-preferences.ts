import { normalizeCategoryIds } from "./constants";
import type { FilterState } from "./types";

export interface UserJobPreferences {
  selectedCategories: string[];
  minSalary: number;
  preferredLocation: string;
  workplaceType: FilterState["workplaceType"];
  experienceLevel: NonNullable<FilterState["experienceLevel"]>;
}

export const DEFAULT_USER_PREFERENCES: UserJobPreferences = {
  selectedCategories: [],
  minSalary: 0,
  preferredLocation: "",
  workplaceType: "all",
  experienceLevel: "all",
};

export function mapWorkArrangementToWorkplaceType(
  workArrangement?: string | null,
  workType?: string | null
): FilterState["workplaceType"] {
  const wt = (workType || "").toLowerCase().trim();
  const wa = (workArrangement || "").toLowerCase().trim();

  if (wt === "all" || wt === "all workplaces" || wt.includes("both")) {
    return "all";
  }
  if (wt.includes("on-site") || wt.includes("in-office") || wt.includes("onsite")) {
    return "on-site";
  }
  if (wt.includes("hybrid") && !wt.includes("remote")) {
    return "hybrid";
  }
  if (wa === "hybrid_high_pay") return "hybrid";
  if (wa === "both") return "all";
  if (wa === "remote_global" || wa === "remote_regional") return "remote";
  if (wt.includes("remote")) return "remote";
  return "all";
}

export function mapWorkplaceTypeToProfileFields(
  workplaceType: FilterState["workplaceType"]
): {
  work_arrangement: "remote_global" | "remote_regional" | "hybrid_high_pay" | "both";
  work_type: string;
} {
  switch (workplaceType) {
    case "remote":
      return { work_arrangement: "remote_global", work_type: "Remote Only" };
    case "hybrid":
      return { work_arrangement: "hybrid_high_pay", work_type: "Hybrid" };
    case "on-site":
      return { work_arrangement: "both", work_type: "On-Site" };
    default:
      return { work_arrangement: "both", work_type: "All Workplaces" };
  }
}

export function mapSeniorityToExperienceLevel(
  seniority?: string | null
): NonNullable<FilterState["experienceLevel"]> {
  const s = (seniority || "").toLowerCase().trim();
  if (!s || s === "all" || s === "any") return "all";
  if (s.includes("entry") || s.includes("junior") || s.includes("intern")) return "entry";
  if (s.includes("senior") || s.includes("lead") || s.includes("director") || s.includes("exec")) {
    return "senior";
  }
  if (s.includes("mid")) return "mid";
  return "all";
}

export function mapExperienceLevelToSeniority(
  experienceLevel: NonNullable<FilterState["experienceLevel"]>
): string {
  switch (experienceLevel) {
    case "entry":
      return "Entry-level";
    case "mid":
      return "Mid-level";
    case "senior":
      return "Senior/Lead";
    default:
      return "Any";
  }
}

export function normalizePreferredLocation(location?: string | null): string {
  const trimmed = (location || "").trim();
  if (!trimmed) return "";
  const lower = trimmed.toLowerCase();
  if (lower === "worldwide" || lower === "anywhere" || lower === "any" || lower === "all") {
    return "";
  }
  return trimmed;
}

export function normalizeUserPreferences(
  input?: Partial<UserJobPreferences> | null
): UserJobPreferences {
  if (!input) return { ...DEFAULT_USER_PREFERENCES };

  const selectedCategories = Array.isArray(input.selectedCategories)
    ? normalizeCategoryIds(input.selectedCategories)
    : [];

  const parsedSalary =
    typeof input.minSalary === "number" && Number.isFinite(input.minSalary) && input.minSalary > 0
      ? Math.round(input.minSalary)
      : 0;

  const workplaceType: FilterState["workplaceType"] =
    input.workplaceType === "remote" ||
    input.workplaceType === "hybrid" ||
    input.workplaceType === "on-site"
      ? input.workplaceType
      : "all";

  const experienceLevel: NonNullable<FilterState["experienceLevel"]> =
    input.experienceLevel === "entry" ||
    input.experienceLevel === "mid" ||
    input.experienceLevel === "senior"
      ? input.experienceLevel
      : "all";

  return {
    selectedCategories,
    minSalary: parsedSalary,
    preferredLocation: normalizePreferredLocation(input.preferredLocation),
    workplaceType,
    experienceLevel,
  };
}

export function hasAnySavedPreferences(prefs: UserJobPreferences): boolean {
  return (
    prefs.selectedCategories.length > 0 ||
    prefs.minSalary > 0 ||
    Boolean(prefs.preferredLocation) ||
    prefs.workplaceType !== "all" ||
    prefs.experienceLevel !== "all"
  );
}
