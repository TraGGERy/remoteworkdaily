import { Job, FilterState } from "./types";
import { isTrueWorldwideJob } from "./utils";
import { normalizeCategoryIds } from "./constants";

const ONE_DAY_MS = 24 * 3600 * 1000;

export function getSortablePostedTimestamp(
  postedAt: string | undefined,
  nowMs: number = Date.now()
): number {
  if (!postedAt) return -Infinity;
  const parsed = new Date(postedAt).getTime();
  if (isNaN(parsed) || parsed > nowMs + ONE_DAY_MS) {
    return -Infinity;
  }
  return parsed;
}

export function isPostedTodayUtcOrRecent(
  postedAt: string | undefined,
  nowMs: number = Date.now()
): boolean {
  const time = getSortablePostedTimestamp(postedAt, nowMs);
  if (time === -Infinity) return false;
  if (nowMs - time <= ONE_DAY_MS) return true;
  const nowDate = new Date(nowMs);
  const jobDate = new Date(time);
  return (
    nowDate.getUTCFullYear() === jobDate.getUTCFullYear() &&
    nowDate.getUTCMonth() === jobDate.getUTCMonth() &&
    nowDate.getUTCDate() === jobDate.getUTCDate()
  );
}

export function compareJobsByLatestDate(
  a: Job,
  b: Job,
  nowMs: number = Date.now(),
  options: { respectSticky?: boolean } = {}
): number {
  const timeA = getSortablePostedTimestamp(a.postedAt, nowMs);
  const timeB = getSortablePostedTimestamp(b.postedAt, nowMs);

  const validA = timeA !== -Infinity;
  const validB = timeB !== -Infinity;
  if (validA && !validB) return -1;
  if (!validA && validB) return 1;

  const todayA = isPostedTodayUtcOrRecent(a.postedAt, nowMs);
  const todayB = isPostedTodayUtcOrRecent(b.postedAt, nowMs);
  if (todayA && !todayB) return -1;
  if (!todayA && todayB) return 1;

  // Within older (non-today) postings, preserve sticky priority when requested
  if (options.respectSticky && !todayA && !todayB) {
    if (a.sticky && !b.sticky) return -1;
    if (!a.sticky && b.sticky) return 1;
  }

  if (timeA !== timeB) {
    return timeB - timeA;
  }

  if (options.respectSticky) {
    if (a.sticky && !b.sticky) return -1;
    if (!a.sticky && b.sticky) return 1;
  }

  return 0;
}

function matchesSingleCategory(job: Job, targetCat: string): boolean {
  const jobTags = Array.isArray(job.tags) ? job.tags : [];
  if (targetCat === "tasks" || targetCat === "task") {
    if (job.category === "tasks" || (job as unknown as { category?: string }).category === "task" || Boolean(job.isTask)) return true;
    if (jobTags.some((t) => /\b(task|tasks|gig|bounty|microtask|micro-task|annotation|rlhf|playtest|usability|transcription|tutoring|screener|ugc)\b/i.test(t))) return true;
    if (/\b(task|tasks|gig|bounty|microtask|micro-task|annotation|rlhf|playtest|usability|transcription|tutoring|screener|ugc)\b/i.test(job.title || "")) return true;
    return false;
  }
  if (Boolean(job.isTask) || job.category === "tasks") {
    return false;
  }
  if (job.category && job.category.toLowerCase() === targetCat) return true;
  if (jobTags.some((t) => t.toLowerCase() === targetCat || t.toLowerCase().includes(targetCat))) return true;
  if (targetCat === "dev" && /developer|engineer|software|fullstack|full-stack|frontend|front-end|backend|back-end|devops|architect|programmer|coding|web dev/i.test(job.title || "")) return true;
  if (targetCat === "design" && /designer|design|ui|ux|graphic|creative director|art director|product design/i.test(job.title || "")) return true;
  if (targetCat === "exec" && jobTags.some((t) => /executive|director|vp|c-level|lead/i.test(t))) return true;
  if (targetCat === "exec" && /executive|director|chief|vp|vice president|head of/i.test(job.title || "")) return true;
  if (targetCat === "marketing" && /marketing|seo|growth|copywriter|acquisition|content/i.test(job.title || "")) return true;
  if (targetCat === "sales" && /sales|account exec|sdr|bdr|business dev|account manager/i.test(job.title || "")) return true;
  if (targetCat === "support" && /support|customer service|customer success|client success/i.test(job.title || "")) return true;
  if (targetCat === "ops" && /ops|devops|operations|sre|sysadmin|cloud|infrastructure|product manager|project manager/i.test(job.title || "")) return true;
  if (targetCat === "finance" && /finance|accounting|accountant|payroll|tax|auditor/i.test(job.title || "")) return true;
  if (targetCat === "farming" && /farm|agricult|agronom/i.test(job.title || "")) return true;
  if (targetCat === "trades" && /trade|mechanic|electrician|technician|welder|machinist|manufacturing|maintenance/i.test(job.title || "")) return true;
  if (targetCat === "logistics" && /logistic|supply chain|driver|courier|freight|warehouse|dispatch|shipping|customs|fleet/i.test(job.title || "")) return true;
  if (targetCat === "construction" && /construct|real estate|property manager|civil|carpenter|plumber|site manager|superintendent/i.test(job.title || "")) return true;
  if (targetCat === "legal" && /legal|lawyer|attorney|paralegal|counsel|compliance|contract|regulatory/i.test(job.title || "")) return true;
  if (targetCat === "hr" && /\bhr\b|human resources|recruiter|recruiting|talent acquisition|people partner|people ops/i.test(job.title || "")) return true;
  if (targetCat === "retail" && /retail|store manager|store associate|cashier|merchandis|e-commerce|ecommerce|inventory/i.test(job.title || "")) return true;
  if (targetCat === "science" && /scientist|biotech|biologist|chemist|laboratory|lab tech|researcher|environmental|energy/i.test(job.title || "")) return true;
  if (targetCat === "media" && /media|journalist|editor|editorial|video|producer|photographer|communications|public relations/i.test(job.title || "")) return true;
  if (targetCat === "admin" && /admin|administrative|executive assistant|office manager|receptionist|coordinator|clerk|data entry/i.test(job.title || "")) return true;
  if (targetCat === "security" && /security|safety|cybersecurity|infosec|guard|loss prevention|compliance officer/i.test(job.title || "")) return true;
  if (targetCat === "medical" && /medical|healthcare|nurse|doctor|clinical|therapist|pharmacy/i.test(job.title || "")) return true;
  if (targetCat === "education" && /education|teacher|instructor|coach|professor|curriculum/i.test(job.title || "")) return true;
  if (targetCat === "hospitality" && /hospitality|chef|hotel|restaurant|catering|travel/i.test(job.title || "")) return true;
  return false;
}

const REGION_KEYWORD_MAP: Record<string, string[]> = {
  region_af: [
    "africa", "south africa", "zimbabwe", "kenya", "nigeria", "ghana", "egypt", "rwanda", "uganda",
    "morocco", "tanzania", "ethiopia", "cape town", "johannesburg", "pretoria", "harare", "nairobi",
    "lagos", "cairo", "accra", "kigali", "dpsa", "nepad", "sadc", "za", "zw", "ke", "ng", "gh", "eg", "rw"
  ],
  region_eu: [
    "europe", "european", "uk", "united kingdom", "germany", "france", "spain", "italy", "netherlands",
    "portugal", "ireland", "sweden", "poland", "switzerland", "brussels", "berlin", "london", "paris",
    "amsterdam", "madrid", "lisbon", "de", "fr", "es", "nl", "pt", "ie", "se", "ch", "pl"
  ],
  region_na: [
    "north america", "united states", "usa", "us", "canada", "mexico", "new york", "san francisco",
    "toronto", "vancouver", "ca", "mx"
  ],
  region_la: [
    "latin america", "brazil", "argentina", "colombia", "chile", "peru", "uruguay", "sao paulo",
    "buenos aires", "bogota", "br", "ar", "co", "cl"
  ],
  region_as: [
    "asia", "singapore", "india", "japan", "tokyo", "bangalore", "delhi", "south korea", "taiwan",
    "vietnam", "thailand", "indonesia", "philippines", "sg", "in", "jp", "kr", "tw", "ph"
  ],
  region_oc: [
    "oceania", "australia", "new zealand", "sydney", "melbourne", "auckland", "au", "nz"
  ],
  region_me: [
    "middle east", "uae", "united arab emirates", "dubai", "saudi arabia", "riyadh", "qatar", "doha", "ae", "sa", "qa"
  ],
};

const COUNTRY_ALIAS_MAP: Record<string, string[]> = {
  za: ["south africa", "cape town", "johannesburg", "pretoria", "durban", "midrand", "dpsa", "sars", "za"],
  "south africa": ["south africa", "cape town", "johannesburg", "pretoria", "durban", "midrand", "dpsa", "sars", "za"],
  zw: ["zimbabwe", "harare", "bulawayo", "sadc", "psc_zw", "zw"],
  zimbabwe: ["zimbabwe", "harare", "bulawayo", "sadc", "psc_zw", "zw"],
  ke: ["kenya", "nairobi", "mombasa", "ke"],
  kenya: ["kenya", "nairobi", "mombasa", "ke"],
  ng: ["nigeria", "lagos", "abuja", "ng"],
  nigeria: ["nigeria", "lagos", "abuja", "ng"],
  gh: ["ghana", "accra", "gh"],
  ghana: ["ghana", "accra", "gh"],
  eg: ["egypt", "cairo", "alexandria", "eg"],
  egypt: ["egypt", "cairo", "alexandria", "eg"],
  us: ["united states", "usa", "us"],
  "united states": ["united states", "usa", "us"],
  uk: ["united kingdom", "uk", "london", "great britain", "england", "scotland", "wales"],
  "united kingdom": ["united kingdom", "uk", "london", "great britain", "england", "scotland", "wales"],
  ca: ["canada", "toronto", "vancouver", "montreal", "ca"],
  canada: ["canada", "toronto", "vancouver", "montreal", "ca"],
  de: ["germany", "berlin", "munich", "frankfurt", "de"],
  germany: ["germany", "berlin", "munich", "frankfurt", "de"],
};

export function filterJobs(jobs: Job[], filters: Partial<FilterState>): Job[] {
  // Only display active jobs
  let result = jobs.filter((job) => job.status !== "pending_payment" && job.status !== "archived" && job.isActive !== false);

  // 1. Search Query (title, company, description, tags, location) - Supports multi-word tokens
  if (filters.query && filters.query.trim()) {
    const q = filters.query.toLowerCase().trim();
    const tokens = q.split(/\s+/).filter(Boolean);
    result = result.filter((job) => {
      const fullText = [
        job.title || "",
        job.company || "",
        job.location || "",
        Array.isArray(job.tags) ? job.tags.join(" ") : "",
        job.description || ""
      ].join(" ").toLowerCase();

      return tokens.every((token) => fullText.includes(token));
    });
  }

  // 1.5 Company
  if (filters.company && filters.company.trim()) {
    const comp = filters.company.toLowerCase().trim();
    result = result.filter(
      (job) =>
        (job.companySlug && job.companySlug.toLowerCase() === comp) ||
        (job.company && job.company.toLowerCase() === comp) ||
        (job.company && job.company.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") === comp)
    );
  }

  // 2. Category & Multi-Category (supports category slug, categories[], tags, and role keywords)
  const targetCategories: string[] = [];
  if (Array.isArray(filters.categories) && filters.categories.length > 0) {
    for (const raw of filters.categories) {
      if (typeof raw !== "string") continue;
      const trimmed = raw.toLowerCase().trim();
      if (!trimmed || trimmed === "all") continue;
      const norm = normalizeCategoryIds([trimmed])[0] || trimmed;
      if (!targetCategories.includes(norm)) {
        targetCategories.push(norm);
      }
    }
  }
  if (filters.category && filters.category !== "all" && filters.category.trim() !== "") {
    const trimmed = filters.category.toLowerCase().trim();
    const norm = normalizeCategoryIds([trimmed])[0] || trimmed;
    if (!targetCategories.includes(norm)) {
      targetCategories.push(norm);
    }
  }

  if (targetCategories.length > 0) {
    result = result.filter((job) =>
      targetCategories.some((targetCat) => matchesSingleCategory(job, targetCat))
    );
  }

  // 2.5 Workplace Type (remote, on-site, hybrid)
  if (filters.workplaceType && filters.workplaceType !== "all") {
    result = result.filter((job) => {
      let type = job.workplaceType;
      if (!type) {
        const loc = (job.location || "").toLowerCase();
        if (loc.includes("hybrid")) type = "hybrid";
        else if (loc.includes("remote") || loc.includes("worldwide") || loc.includes("anywhere")) type = "remote";
        else type = "on-site";
      }
      return type === filters.workplaceType;
    });
  }

  // 3. Location (Smart global country and regional matching)
  if (filters.location && filters.location.trim()) {
    const loc = filters.location.toLowerCase().trim();
    const isWorldwideLoc = loc === "worldwide" || loc === "anywhere";
    const regionKeywords = REGION_KEYWORD_MAP[loc];
    const countryAliases = COUNTRY_ALIAS_MAP[loc];

    result = result.filter((job) => {
      const jobLoc = (job.location || "").toLowerCase();
      const jobCode = (job.locationCode || "").toLowerCase();
      const isWorldwideJob = isTrueWorldwideJob(job.location, job.workArrangement, job.workplaceType) ||
        jobLoc.includes("worldwide") || jobLoc.includes("anywhere");

      if (isWorldwideLoc) {
        return isWorldwideJob;
      }

      if (regionKeywords) {
        const matchesRegion = regionKeywords.some((k) => jobLoc.includes(k) || jobCode === k);
        return matchesRegion || isWorldwideJob;
      }

      if (countryAliases) {
        const matchesCountry = countryAliases.some((alias) => jobLoc.includes(alias) || jobCode === alias);
        return matchesCountry || isWorldwideJob;
      }

      return jobLoc.includes(loc) || jobCode.includes(loc) || isWorldwideJob;
    });
  }

  // 4. Minimum Salary (normalize k-shorthand e.g. 200 -> 200000)
  if (filters.minSalary && filters.minSalary > 0) {
    const minSalThreshold = filters.minSalary < 1000 ? filters.minSalary * 1000 : filters.minSalary;
    result = result.filter((job) => {
      const maxSal = job.salaryMax || job.salaryMin || 0;
      return maxSal >= minSalThreshold;
    });
  }

  // 5. Benefits
  if (filters.benefits && filters.benefits.length > 0) {
    result = result.filter((job) => {
      const jobBenefits = job.benefits || [];
      return filters.benefits!.every((b) => jobBenefits.includes(b));
    });
  }

  // 6. Tags
  if (filters.tags && filters.tags.length > 0) {
    result = result.filter((job) => {
      const jobTags = job.tags || [];
      return filters.tags!.every((t) =>
        jobTags.some((jt) => jt.toLowerCase() === t.toLowerCase())
      );
    });
  }

  // 6.5 Direct Company Careers / ATS Filter (CareerHound model)
  if (filters.directAtsOnly) {
    result = result.filter(
      (job) => job.source === "ats" || Boolean(job.atsProvider) || Boolean(job.isDirectCompanyPost)
    );
  }

  // 6.6 Freshness Filter (1h, 6h, 24h, or 7d — Minutes-Old Job Hack)
  if (filters.freshness && filters.freshness !== "all") {
    const now = Date.now();
    const cutoffHours =
      filters.freshness === "1h"
        ? 1
        : filters.freshness === "6h"
        ? 6
        : filters.freshness === "24h"
        ? 24
        : 168; // 7 days
    const cutoffMs = cutoffHours * 60 * 60 * 1000;
    result = result.filter((job) => {
      const jobTime = new Date(job.postedAt).getTime();
      return !isNaN(jobTime) && now - jobTime <= cutoffMs;
    });
  }

  // 6.7 Transparent Pay Only (Eliminate hidden salary range jobs)
  if (filters.transparentPayOnly) {
    result = result.filter((job) => (job.salaryMin && job.salaryMin > 0) || (job.salaryMax && job.salaryMax > 0));
  }

  // 6.8 100% True Worldwide Only (No sneaky US-only or hybrid traps)
  if (filters.worldwideOnly) {
    result = result.filter((job) =>
      isTrueWorldwideJob(job.location, job.workArrangement, job.workplaceType)
    );
  }

  // 6.9 Low Competition Only (<15 applicants or posted in last 24h)
  if (filters.lowCompetitionOnly) {
    const now = Date.now();
    result = result.filter((job) => {
      const jobTime = new Date(job.postedAt).getTime();
      const isUnder24h = !isNaN(jobTime) && now - jobTime <= 24 * 3600 * 1000;
      return (job.appliesCount || 0) <= 15 || isUnder24h;
    });
  }

  // 6.10 Public Sector / Government Only Toggle
  if (filters.publicSectorOnly) {
    result = result.filter((job) => Boolean(job.isPublicSector || job.isGovernment));
  }

  // 6.11 Public Sector Specific Sector Filter (EU, National, UN/International, Regional)
  if (filters.sector && filters.sector !== "all") {
    result = result.filter((job) => job.publicSectorType === filters.sector);
  }

  // 6.12 Eligibility Restrictions (Open Worldwide, Citizenship Required, Visa Sponsored)
  if (filters.eligibility && filters.eligibility !== "all") {
    result = result.filter((job) => job.eligibilityType === filters.eligibility);
  }

  // 6.13 Language Requirements (English Only vs. Multilingual)
  if (filters.languageReq && filters.languageReq !== "all") {
    result = result.filter((job) => {
      const langs = job.languagesRequired || [];
      if (filters.languageReq === "en_only") {
        return (
          langs.length <= 1 ||
          langs.every((l) => l.toLowerCase().includes("english") || l.toLowerCase().includes("en"))
        );
      }
      if (filters.languageReq === "multilingual") {
        return langs.length >= 2;
      }
      return true;
    });
  }

  // 6.14 Application Deadline Urgency (<48h closing soon, next 7 days)
  if (filters.deadlineUrgency && filters.deadlineUrgency !== "all") {
    const now = Date.now();
    result = result.filter((job) => {
      if (!job.applicationDeadline) return false;
      const deadlineMs = new Date(job.applicationDeadline).getTime();
      if (isNaN(deadlineMs) || deadlineMs <= now) return false;
      const msLeft = deadlineMs - now;
      if (filters.deadlineUrgency === "closing_48h") {
        return msLeft <= 48 * 3600 * 1000;
      }
      if (filters.deadlineUrgency === "next_7d") {
        return msLeft <= 7 * 24 * 3600 * 1000;
      }
      return true;
    });
  }

  // 6.15 Tasks & Micro-Gigs Specific Filters
  if (filters.tasksOnly) {
    result = result.filter((job) => Boolean(job.isTask) || job.category === "tasks");
  }

  if (filters.taskType) {
    result = result.filter((job) => job.taskType === filters.taskType);
  }

  // 6.16 Experience Level Filter (Entry-Level / Junior, Mid-Level, Senior / Lead)
  if (filters.experienceLevel && filters.experienceLevel !== "all") {
    const ENTRY_INCLUDE_RE =
      /\b(junior|jr\.?|entry[- ]?level|intern|internship|graduate|new\s+grad|associate|apprentice|trainee|beginner)\b|\b(?:engineer|developer|designer|analyst|specialist|coordinator|representative|support|assistant|technician)\s+(?:i|1)\b/i;
    const ENTRY_DESC_RE = /\b(entry[- ]?level|0\s*[-–]\s*2\s+years?|no\s+(?:prior\s+)?experience|junior|new\s+grad(?:uate)?)\b/i;
    const SENIOR_EXCLUDE_RE =
      /\b(senior|sr\.?|staff|principal|lead|director|vp|vice\s+president|head\s+of|chief|cto|ceo|cfo|vp\s+of)\b/i;
    const SENIOR_INCLUDE_RE =
      /\b(senior|sr\.?|staff|principal|lead|manager|director|vp|vice\s+president|head\s+of|chief|architect)\b/i;

    if (filters.experienceLevel === "entry") {
      result = result.filter((job) => {
        const title = job.title || "";
        const tagsStr = Array.isArray(job.tags) ? job.tags.join(" ") : "";
        const desc = job.description || "";
        if (SENIOR_EXCLUDE_RE.test(title)) return false;
        return ENTRY_INCLUDE_RE.test(title) || ENTRY_INCLUDE_RE.test(tagsStr) || ENTRY_DESC_RE.test(desc);
      });
    } else if (filters.experienceLevel === "senior") {
      result = result.filter((job) => {
        const title = job.title || "";
        const tagsStr = Array.isArray(job.tags) ? job.tags.join(" ") : "";
        return SENIOR_INCLUDE_RE.test(title) || SENIOR_INCLUDE_RE.test(tagsStr);
      });
    } else if (filters.experienceLevel === "mid") {
      result = result.filter((job) => {
        const title = job.title || "";
        return !ENTRY_INCLUDE_RE.test(title) && !SENIOR_INCLUDE_RE.test(title);
      });
    }
  }

  // 7. Sorting
  const sortNowMs = Date.now();
  result.sort((a, b) => {
    const sortBy = filters.sortBy || "default";

    if (sortBy === "default" || sortBy === "date") {
      return compareJobsByLatestDate(a, b, sortNowMs, {
        respectSticky: sortBy !== "date",
      });
    }

    // Pinned/Sticky jobs stay at top unless sorting by salary or views
    if (sortBy !== "salary" && sortBy !== "views") {
      if (a.sticky && !b.sticky) return -1;
      if (!a.sticky && b.sticky) return 1;
    }

    switch (sortBy) {
      case "salary": {
        const salA = a.salaryMax || a.salaryMin || 0;
        const salB = b.salaryMax || b.salaryMin || 0;
        return salB - salA;
      }
      case "views":
        return (b.viewsCount || 0) - (a.viewsCount || 0);
      case "applied":
        return (b.appliesCount || 0) - (a.appliesCount || 0);
      case "hot":
        return ((b.viewsCount || 0) + (b.appliesCount || 0) * 3) - ((a.viewsCount || 0) + (a.appliesCount || 0) * 3);
      case "benefits":
        return (b.benefits || []).length - (a.benefits || []).length;
      default:
        return compareJobsByLatestDate(a, b, sortNowMs, { respectSticky: true });
    }
  });

  return result;
}
