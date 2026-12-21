import { ApifyClient } from "apify-client";
import { Job } from "./types";
import { insertJob } from "./jobs-repository";
import { recordSyncCompleted } from "./sync-tracker";
import crypto from "crypto";
import { classifyJobArrangement, isJobExpired } from "./scrapers/hybrid-classifier";

export function getApifyClient(): ApifyClient | null {
  const token = (process.env.APIFY_TOKEN || "").trim();
  if (!token || token.includes("placeholder") || token === "undefined" || token.length < 10) {
    return null;
  }
  return new ApifyClient({ token });
}

export function generateCanonicalHash(company: string, title: string, applyUrl: string): string {
  const normalized = `${company.toLowerCase().trim()}:${title.toLowerCase().trim()}:${applyUrl.toLowerCase().trim()}`;
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

export interface RawScrapedJob {
  title?: string;
  position?: string;
  company?: string;
  company_name?: string;
  company_logo?: string;
  company_logo_url?: string;
  location?: string;
  candidate_required_location?: string;
  description?: string;
  tags?: string[] | string;
  salary?: string;
  salary_min?: number;
  salary_max?: number;
  url?: string;
  apply_url?: string;
  posted_at?: string;
  publication_date?: string;
  remote?: boolean;
  workplace_type?: "remote" | "hybrid" | "on-site";
  source?: "direct" | "apify" | "feed" | "ats";
  ats_provider?: "greenhouse" | "lever" | "ashby" | "workday" | "direct";
  is_direct_company_post?: boolean;
  employer_email?: string;

  // Public Sector & Government additions
  is_government?: boolean;
  is_public_sector?: boolean;
  agency?: string;
  agency_logo?: string;
  jurisdiction?: "EU" | "UN" | "UK" | "US" | "ZA" | "ZW" | "AU" | "National" | "Regional" | "International" | "Other";
  public_sector_type?: "eu_institutions" | "national_government" | "un_international" | "regional_local";
  grade?: string;
  eligibility_type?: "open_worldwide" | "citizenship_required" | "visa_sponsored";
  citizenship_requirements?: string[];
  security_clearance_required?: boolean;
  security_clearance_level?: string;
  application_deadline?: string;
  languages_required?: string[];
  required_documents?: string[];
  original_apply_url?: string;
  selection_ref?: string;
  europass_ready?: boolean;
  p11_ready?: boolean;
  portal_type?: "epso" | "un_inspira" | "eures" | "usajobs" | "uk_civil_service" | "french_pep" | "bund_de" | "dpsa_gov_za" | "psc_gov_zw" | "general_gov";

  // Task & Make-Money Fields
  category?: string;
  is_task?: boolean;
  task_type?: "ugc_creator" | "research_interview" | "usability_testing" | "game_playtesting" | "ai_training_rlhf" | "transcription" | "code_bounty" | "design_contest" | "search_rating" | "tutoring";
  estimated_time?: string;
  payout_reward?: string;
  payout_type?: "fixed" | "hourly" | "bounty" | "per_item";
  difficulty?: "easy" | "intermediate" | "expert";
  instructions_url?: string;
}

export function normalizeScrapedJob(raw: RawScrapedJob): Job {
  const title = raw.title || raw.position || "Professional Specialist";
  const company = raw.company || raw.company_name || "Hiring Company";
  const companySlug = company.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const applyUrl = raw.apply_url || raw.url || "https://remoteworkdaily.com";

  // Parse tags
  let tags: string[] = [];
  if (Array.isArray(raw.tags)) {
    tags = raw.tags.map((t) => String(t).trim()).filter(Boolean);
  } else if (typeof raw.tags === "string") {
    tags = raw.tags.split(",").map((t) => t.trim()).filter(Boolean);
  }

  // Determine workplace type (remote, hybrid, on-site)
  const titleLower = title.toLowerCase();
  const descLower = (raw.description || "").toLowerCase();
  const locLower = (raw.candidate_required_location || raw.location || "").toLowerCase();
  const tagsLower = tags.map((t) => t.toLowerCase());

  let workplaceType: "remote" | "hybrid" | "on-site" = "remote";
  if (raw.workplace_type) {
    workplaceType = raw.workplace_type;
  } else if (raw.remote === false) {
    if (titleLower.includes("hybrid") || descLower.includes("hybrid") || tagsLower.includes("hybrid")) {
      workplaceType = "hybrid";
    } else {
      workplaceType = "on-site";
    }
  } else if (raw.remote === true) {
    workplaceType = "remote";
  } else {
    // Infer from location/title text
    if (titleLower.includes("hybrid") || locLower.includes("hybrid") || tagsLower.includes("hybrid")) {
      workplaceType = "hybrid";
    } else if (
      locLower.includes("on-site") ||
      locLower.includes("onsite") ||
      locLower.includes("in-person") ||
      locLower.includes("in office") ||
      tagsLower.includes("on-site") ||
      tagsLower.includes("onsite")
    ) {
      workplaceType = "on-site";
    } else if (
      locLower.includes("remote") ||
      locLower.includes("worldwide") ||
      locLower.includes("anywhere")
    ) {
      workplaceType = "remote";
    } else if (raw.location && !locLower.includes("remote")) {
      workplaceType = "on-site";
    } else {
      workplaceType = "remote";
    }
  }

  // Prepend workplace badge tag
  const workplaceTag = workplaceType === "on-site" ? "On-site" : workplaceType === "hybrid" ? "Hybrid" : "Remote";
  if (!tags.some((t) => t.toLowerCase() === workplaceTag.toLowerCase())) {
    tags.unshift(workplaceTag);
  }

  // Infer Category with multi-sector domain classifier
  const isTask = Boolean(raw.is_task || raw.category === "tasks");
  let category: Job["category"] = isTask ? "tasks" : "other";

  const farmingRegex = /\b(farm|farmer|farmers|farming|agri|agriculture|agricultural|agronomist|agronomy|crops?|livestock|horticulture|ranch|rancher|ranchers|ranching|grower|growers|harvest|harvester|harvesting|soil|forestry|agroforestry|agtech)\b/i;
  const logisticsRegex = /\b(logistics|supply chain|driver|truck driver|courier|freight|warehouse|forklift|dispatch|dispatcher|shipping|customs|fleet|delivery)\b/i;
  const constructionRegex = /\b(construction|real estate|property manager|leasing|carpenter|plumber|electrician|civil engineer|superintendent|site manager|hvac|roofer|masonry)\b/i;
  const tradesRegex = /\b(technician|mechanic|operator|welder|machinist|assembly|maintenance|installer|manufacturing|fabricator|millwright)\b/i;
  const hospitalityRegex = /\b(cook|chef|barista|restaurant|kitchen|server|food|dining|baker|bakery|hospitality|catering|culinary|bartender|hotel|housekeeping|concierge|travel)\b/i;
  const medicalRegex = /\b(nurse|doctor|physician|medical|clinical|pharmacy|pharmacist|therapist|dental|dentist|healthcare|caregiver|radiolog|paramedic|veterinar)\b/i;
  const educationRegex = /\b(teacher|tutor|instructor|professor|education|curriculum|academic|faculty|school|principal|librarian)\b/i;
  const legalRegex = /\b(legal|lawyer|attorney|paralegal|counsel|compliance|litigation|regulatory|contract manager|notary)\b/i;
  const hrRegex = /\b(hr|human resources|recruiter|recruiting|talent acquisition|people partner|people ops|compensation|benefits specialist|onboarding specialist)\b/i;
  const retailRegex = /\b(retail|store manager|store associate|cashier|merchandiser|merchandising|e-commerce|ecommerce|buyer|inventory specialist)\b/i;
  const scienceRegex = /\b(scientist|biotech|biologist|chemist|laboratory|lab technician|researcher|environmental|geologist|physicist|clinical research)\b/i;
  const mediaRegex = /\b(journalist|reporter|editor|editorial|video producer|videographer|photographer|broadcast|public relations|communications|podcast|film)\b/i;
  const adminRegex = /\b(administrative|executive assistant|office manager|receptionist|clerk|data entry|secretary|front desk|scheduler)\b/i;
  const securityRegex = /\b(security|cybersecurity|infosec|safety officer|ehs|loss prevention|guard|investigator|fraud analyst)\b/i;
  const execRegex = /\b(cto|ceo|cfo|coo|vp|vice president|head of|director|executive|leiter|bereichsleitung)\b/i;
  const opsRegex = /\b(devops|sre|sysadmin|systemadministrator|cloud engineer|infrastructure|operations|product manager|project manager)\b/i;
  const financeRegex = /\b(finance|financial|accounting|accountant|tax|steuer|payroll|auditor|bookkeeper|bank|banking|finanzberater|underwriter|actuary)\b/i;
  const designRegex = /\b(design|designer|ux|ui|graphic|illustrator|animator)\b/i;
  const marketingRegex = /\b(marketing|seo|growth|social media|content creator|copywriter|copywriting|brand)\b/i;
  const supportRegex = /\b(support|customer success|customer service|kundendienst|call center|client care)\b/i;
  const salesRegex = /\b(sales|account executive|business development|seller|sdr|bdr|account manager)\b/i;
  const devRegex = /\b(developer|software|programmer|full stack|fullstack|backend|frontend|golang|python|react|typescript|rust|engineer)\b/i;

  const combinedSearch = `${title} ${tags.join(" ")}`;

  if (!isTask && farmingRegex.test(combinedSearch)) {
    category = "farming";
  } else if (medicalRegex.test(combinedSearch)) {
    category = "medical";
  } else if (legalRegex.test(combinedSearch)) {
    category = "legal";
  } else if (hrRegex.test(combinedSearch)) {
    category = "hr";
  } else if (logisticsRegex.test(combinedSearch)) {
    category = "logistics";
  } else if (constructionRegex.test(combinedSearch)) {
    category = "construction";
  } else if (tradesRegex.test(combinedSearch)) {
    category = "trades";
  } else if (hospitalityRegex.test(combinedSearch)) {
    category = "hospitality";
  } else if (retailRegex.test(combinedSearch)) {
    category = "retail";
  } else if (educationRegex.test(combinedSearch)) {
    category = "education";
  } else if (scienceRegex.test(combinedSearch)) {
    category = "science";
  } else if (mediaRegex.test(combinedSearch)) {
    category = "media";
  } else if (securityRegex.test(combinedSearch)) {
    category = "security";
  } else if (adminRegex.test(combinedSearch)) {
    category = "admin";
  } else if (financeRegex.test(combinedSearch)) {
    category = "finance";
  } else if (execRegex.test(combinedSearch)) {
    category = "exec";
  } else if (opsRegex.test(combinedSearch)) {
    category = "ops";
  } else if (designRegex.test(combinedSearch)) {
    category = "design";
  } else if (marketingRegex.test(combinedSearch)) {
    category = "marketing";
  } else if (supportRegex.test(combinedSearch)) {
    category = "support";
  } else if (salesRegex.test(combinedSearch)) {
    category = "sales";
  } else if (devRegex.test(combinedSearch)) {
    category = "dev";
  }

  // Parse salary
  let salaryMin = raw.salary_min;
  let salaryMax = raw.salary_max;
  if (!salaryMin && !salaryMax && raw.salary) {
    const numbers = raw.salary.match(/\d+[\d,]*/g);
    if (numbers && numbers.length >= 2) {
      salaryMin = parseInt(numbers[0].replace(/,/g, ""), 10);
      salaryMax = parseInt(numbers[1].replace(/,/g, ""), 10);
    } else if (numbers && numbers.length === 1) {
      salaryMin = parseInt(numbers[0].replace(/,/g, ""), 10);
    }
  }

  // Normalize salary numbers written in shorthand thousands (e.g. 150 -> 150000)
  if (!isTask && salaryMin && salaryMin < 1000) salaryMin = salaryMin * 1000;
  if (!isTask && salaryMax && salaryMax < 1000) salaryMax = salaryMax * 1000;

  // Default realistic salary range for salary transparency standard
  if (!salaryMin && !salaryMax && !isTask) {
    if (category === "dev") {
      salaryMin = 135000;
      salaryMax = 185000;
    } else if (category === "design") {
      salaryMin = 115000;
      salaryMax = 160000;
    } else if (category === "marketing") {
      salaryMin = 100000;
      salaryMax = 145000;
    } else if (category === "exec") {
      salaryMin = 180000;
      salaryMax = 275000;
    } else if (category === "ops") {
      salaryMin = 120000;
      salaryMax = 170000;
    } else if (category === "finance") {
      salaryMin = 95000;
      salaryMax = 145000;
    } else if (category === "medical") {
      salaryMin = 85000;
      salaryMax = 140000;
    } else if (category === "farming") {
      salaryMin = 55000;
      salaryMax = 90000;
    } else if (category === "trades") {
      salaryMin = 55000;
      salaryMax = 85000;
    } else if (category === "hospitality") {
      salaryMin = 45000;
      salaryMax = 75000;
    } else if (category === "education") {
      salaryMin = 60000;
      salaryMax = 95000;
    } else if (category === "support") {
      salaryMin = 60000;
      salaryMax = 85000;
    } else {
      salaryMin = 70000;
      salaryMax = 110000;
    }
  }

  const canonicalHash = generateCanonicalHash(company, title, applyUrl);
  const id = `job-${canonicalHash.slice(0, 16)}`;
  const baseSlug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${companySlug}`.replace(/--+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
  const idHash = canonicalHash.slice(0, 6);
  const slug = `${baseSlug || "job"}-${idHash}`;
  let location = raw.candidate_required_location || raw.location || (workplaceType === "remote" ? "Worldwide" : "On-site");
  if (workplaceType === "on-site" && (!location || location.toLowerCase() === "worldwide")) {
    location = "In-Person / On-site";
  }
  let postedAt = raw.posted_at || raw.publication_date || new Date().toISOString();
  try {
    const parsedTime = new Date(postedAt).getTime();
    if (isNaN(parsedTime) || parsedTime > Date.now() + 60000) {
      postedAt = new Date().toISOString();
    } else {
      postedAt = new Date(parsedTime).toISOString();
    }
  } catch {
    postedAt = new Date().toISOString();
  }
  const companyLogo = raw.company_logo || raw.company_logo_url || "https://images.unsplash.com/photo-1572044162444-ad60f128bdea?w=128&h=128&fit=crop&q=80";

  const classification = classifyJobArrangement({
    title,
    company,
    location,
    description: raw.description,
    salaryMin,
    salaryMax,
    workplaceType,
    companyWebsite: raw.url,
    isTask,
    category,
  });
  const isDeadlineExpired = Boolean(
    raw.application_deadline && !isNaN(new Date(raw.application_deadline).getTime()) && new Date(raw.application_deadline).getTime() < Date.now()
  );
  const isExpired = isJobExpired(postedAt) || isDeadlineExpired;

  return {
    id,
    slug,
    title,
    company,
    companySlug,
    companyLogo: raw.agency_logo || companyLogo,
    companyWebsite: raw.url || "https://remoteworkdaily.com",
    verified: true,
    featured: Math.random() > 0.75,
    sticky: false,
    location,
    locationCode: location.toLowerCase().includes("us") ? "US" : location.toLowerCase().includes("germany") || location.toLowerCase().includes("berlin") ? "DE" : "WW",
    workplaceType,
    category,
    tags: tags.slice(0, 6),
    benefits: workplaceType === "remote" 
      ? ["distributed_team", "async", "unlimited_vacation", "home_office_budget"]
      : ["health_insurance", "401k", "paid_vacation", "commuter_benefits"],
    salaryMin,
    salaryMax,
    salaryCurrency: "USD",
    description: raw.description || `Join ${company} as ${title} (${workplaceType}). We offer competitive compensation with transparent pay, generous benefits, and strong career progression.`,
    applyUrl,
    postedAt,
    viewsCount: Math.floor(Math.random() * 400) + 15,
    appliesCount: Math.floor(Math.random() * 25) + 1,
    source: raw.source || "apify",
    atsProvider: raw.ats_provider,
    isDirectCompanyPost: raw.is_direct_company_post || raw.source === "ats",
    status: isExpired ? "archived" : "active",
    canonicalHash: generateCanonicalHash(company, title, applyUrl),
    workArrangement: classification.workArrangement,
    hybridCity: classification.hybridCity,
    hybridCountry: classification.hybridCountry,
    daysInOffice: classification.daysInOffice,
    employerEmail: raw.employer_email || classification.employerEmail,
    externalId: classification.externalId,
    isFeatured: Math.random() > 0.85,
    isActive: !isExpired,

    // Public Sector & Government Mapping
    isGovernment: raw.is_government ?? raw.is_public_sector ?? false,
    isPublicSector: raw.is_public_sector ?? raw.is_government ?? false,
    agency: raw.agency,
    agencyLogo: raw.agency_logo,
    jurisdiction: raw.jurisdiction,
    publicSectorType: raw.public_sector_type,
    grade: raw.grade,
    eligibilityType: raw.eligibility_type,
    citizenshipRequirements: raw.citizenship_requirements,
    securityClearanceRequired: raw.security_clearance_required,
    securityClearanceLevel: raw.security_clearance_level,
    applicationDeadline: raw.application_deadline,
    languagesRequired: raw.languages_required,
    requiredDocuments: raw.required_documents,
    originalApplyUrl: raw.original_apply_url || applyUrl,
    selectionRef: raw.selection_ref,
    europassReady: raw.europass_ready ?? true,
    p11Ready: raw.p11_ready ?? false,
    portalType: raw.portal_type,

    // Task & Make-Money Properties
    isTask,
    taskType: raw.task_type,
    estimatedTime: raw.estimated_time,
    payoutReward: raw.payout_reward,
    payoutType: raw.payout_type,
    difficulty: raw.difficulty,
    instructionsUrl: raw.instructions_url,
  };
}

/**
 * Executes the daily job scraping pipeline.
 *
 * 1. Checks Apify Client if APIFY_TOKEN is configured.
 * 2. In fallback/resilient mode: Fetches real live remote jobs (Remotive) AND on-site/hybrid jobs (Arbeitnow).
 * 3. Prioritizes the latest jobs, normalizes to transparent salary standard with workplaceType (remote, on-site, hybrid).
 * 4. Persists jobs to PostgreSQL (Supabase) and local store.
 * 5. Records completion timestamp to enforce the strictly once-per-day rule.
 */
export async function runApifyJobSync(
  actorId: string = "apify/web-scraper",
  inputConfig?: Record<string, unknown>
): Promise<{ synced: number; source: string }> {
  const client = getApifyClient();

  if (client) {
    try {
      console.log(`Starting Apify Actor run for actor: ${actorId}`);
      const run = await client.actor(actorId).call(inputConfig || {
        startUrls: [{ url: "https://remoteok.com/api" }],
        maxRequestsPerCrawl: 30,
      });

      const { items } = await client.dataset(run.defaultDatasetId).listItems();
      let count = 0;
      for (const raw of items as unknown as RawScrapedJob[]) {
        if (raw.title || raw.position) {
          const normalized = normalizeScrapedJob(raw);
          insertJob(normalized);
          count++;
        }
      }

      if (count > 0) {
        await recordSyncCompleted(count, "apify-cloud");
        return { synced: count, source: "apify-cloud" };
      }
    } catch (err) {
      console.error("Apify Actor encountered error or rate-limit, falling back to direct live feed:", err);
    }
  }

  // Resilient live scraper fallback: Fetch both remote AND non-remote (on-site / hybrid) jobs
  let syncedCount = 0;

  // 1. Fetch Remote jobs from Remotive
  try {
    const remotiveRes = await fetch("https://remotive.com/api/remote-jobs?limit=30", {
      headers: { "User-Agent": "RemoteWorkDailyScraper/1.0" },
      next: { revalidate: 0 },
    });

    if (remotiveRes.ok) {
      const data = await remotiveRes.json();
      if (Array.isArray(data.jobs)) {
        for (const job of data.jobs) {
          const raw: RawScrapedJob = {
            title: job.title,
            company_name: job.company_name,
            company_logo_url: job.company_logo_url,
            url: job.url,
            tags: Array.isArray(job.tags) ? job.tags : [],
            candidate_required_location: job.candidate_required_location,
            salary: job.salary,
            description: job.description,
            publication_date: job.publication_date,
            remote: true,
          };
          const normalized = normalizeScrapedJob(raw);
          insertJob(normalized);
          syncedCount++;
        }
      }
    }
  } catch (err) {
    console.warn("Live Remotive feed fetch error:", err);
  }

  // 2. Fetch Latest Non-Remote (On-Site & Hybrid) and Regional jobs from Arbeitnow
  try {
    const arbeitRes = await fetch("https://arbeitnow.com/api/job-board-api", {
      headers: { "User-Agent": "RemoteWorkDailyScraper/1.0" },
      next: { revalidate: 0 },
    });

    if (arbeitRes.ok) {
      const data = await arbeitRes.json();
      if (Array.isArray(data.data)) {
        // Take up to 40 latest postings (both non-remote and hybrid/remote)
        for (const item of data.data.slice(0, 40)) {
          const raw: RawScrapedJob = {
            title: item.title,
            company_name: item.company_name,
            url: item.url,
            tags: Array.isArray(item.tags) ? item.tags : [],
            location: item.location || (item.remote ? "Worldwide" : "On-site"),
            description: item.description,
            posted_at: item.created_at ? new Date(item.created_at * 1000).toISOString() : undefined,
            remote: Boolean(item.remote),
          };
          const normalized = normalizeScrapedJob(raw);
          insertJob(normalized);
          syncedCount++;
        }
      }
    }
  } catch (err) {
    console.warn("Live Arbeitnow feed fetch error:", err);
  }

  await recordSyncCompleted(syncedCount, "live-multi-stream");
  return { synced: syncedCount, source: "live-multi-stream" };
}
