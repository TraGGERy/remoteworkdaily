import { BenefitOption, TagCategory } from "./types";

export const ROLE_CATEGORIES: TagCategory[] = [
  { id: "all", label: "All Jobs", icon: "🌐", tag: "" },
  { id: "dev", label: "Developer", icon: "🤓", tag: "dev" },
  { id: "design", label: "Design", icon: "🎨", tag: "design" },
  { id: "marketing", label: "Marketing", icon: "🚥", tag: "marketing" },
  { id: "exec", label: "Executive", icon: "💼", tag: "exec" },
  { id: "sales", label: "Sales & BD", icon: "🤝", tag: "sales" },
  { id: "support", label: "Customer Support", icon: "🎧", tag: "support" },
  { id: "ops", label: "Ops & DevOps", icon: "♾️", tag: "ops" },
  { id: "finance", label: "Finance", icon: "💰", tag: "finance" },
  { id: "farming", label: "Farming & Agriculture", icon: "🚜", tag: "farming" },
  { id: "trades", label: "Trades & Operations", icon: "🔨", tag: "trades" },
  { id: "education", label: "Education", icon: "👨‍🏫", tag: "education" },
  { id: "medical", label: "Medical & Health", icon: "🚑", tag: "medical" },
  { id: "hospitality", label: "Hospitality & Food", icon: "🍽️", tag: "hospitality" },
  { id: "legal", label: "Legal & Compliance", icon: "⚖️", tag: "legal" },
  { id: "hr", label: "HR & Recruiting", icon: "👥", tag: "hr" },
  { id: "retail", label: "Retail & E-Commerce", icon: "🛍️", tag: "retail" },
  { id: "logistics", label: "Logistics & Driving", icon: "🚚", tag: "logistics" },
  { id: "construction", label: "Construction & Real Estate", icon: "🏗️", tag: "construction" },
  { id: "science", label: "Science & Biotech", icon: "🔬", tag: "science" },
  { id: "media", label: "Media & Creative", icon: "🎬", tag: "media" },
  { id: "admin", label: "Admin & Office", icon: "📋", tag: "admin" },
  { id: "security", label: "Security & Safety", icon: "🛡️", tag: "security" },
  { id: "tasks", label: "Tasks & Gigs", icon: "⚡", tag: "tasks" },
  { id: "other", label: "Other Professions", icon: "✨", tag: "other" },
];

const CANONICAL_CATEGORY_IDS = new Set(
  ROLE_CATEGORIES.filter((c) => c.id !== "all").map((c) => c.id)
);

const CATEGORY_ALIAS_MAP: Record<string, string> = {
  dev: "dev",
  developer: "dev",
  developers: "dev",
  "software developer": "dev",
  "software engineer": "dev",
  software: "dev",
  engineering: "dev",
  engineer: "dev",
  frontend: "dev",
  "front-end": "dev",
  backend: "dev",
  "back-end": "dev",
  fullstack: "dev",
  "full-stack": "dev",
  "full stack": "dev",
  web: "dev",
  mobile: "dev",
  ai: "dev",
  "ai / ml": "dev",
  "ai & machine learning": "dev",
  "machine learning": "dev",
  ml: "dev",
  data: "dev",
  "data science": "dev",
  "data scientist": "dev",
  design: "design",
  designer: "design",
  designers: "design",
  ui: "design",
  ux: "design",
  "ui/ux": "design",
  "product design": "design",
  "product designer": "design",
  "graphic designer": "design",
  creative: "design",
  marketing: "marketing",
  growth: "marketing",
  seo: "marketing",
  content: "marketing",
  copywriter: "marketing",
  "social media": "marketing",
  exec: "exec",
  executive: "exec",
  leadership: "exec",
  director: "exec",
  vp: "exec",
  "c-level": "exec",
  sales: "sales",
  "sales & bd": "sales",
  "business development": "sales",
  bd: "sales",
  sdr: "sales",
  bdr: "sales",
  "account executive": "sales",
  support: "support",
  "customer support": "support",
  "customer service": "support",
  "customer success": "support",
  ops: "ops",
  "ops & devops": "ops",
  devops: "ops",
  operations: "ops",
  product: "ops",
  "product manager": "ops",
  "project manager": "ops",
  sre: "ops",
  sysadmin: "ops",
  cloud: "ops",
  infrastructure: "ops",
  finance: "finance",
  accounting: "finance",
  accountant: "finance",
  fintech: "finance",
  tax: "finance",
  audit: "finance",
  farming: "farming",
  "farming & agriculture": "farming",
  agriculture: "farming",
  agronomy: "farming",
  trades: "trades",
  "trades & operations": "trades",
  manufacturing: "trades",
  logistics: "logistics",
  "logistics & driving": "logistics",
  "supply chain": "logistics",
  driving: "logistics",
  driver: "logistics",
  warehouse: "logistics",
  freight: "logistics",
  construction: "construction",
  "construction & real estate": "construction",
  "real estate": "construction",
  property: "construction",
  legal: "legal",
  "legal & compliance": "legal",
  lawyer: "legal",
  attorney: "legal",
  paralegal: "legal",
  compliance: "legal",
  hr: "hr",
  "hr & recruiting": "hr",
  "human resources": "hr",
  recruiting: "hr",
  recruiter: "hr",
  "people ops": "hr",
  retail: "retail",
  "retail & e-commerce": "retail",
  ecommerce: "retail",
  "e-commerce": "retail",
  store: "retail",
  science: "science",
  "science & biotech": "science",
  biotech: "science",
  research: "science",
  laboratory: "science",
  media: "media",
  "media & creative": "media",
  journalism: "media",
  editorial: "media",
  video: "media",
  admin: "admin",
  "admin & office": "admin",
  administrative: "admin",
  "executive assistant": "admin",
  clerical: "admin",
  security: "security",
  "security & safety": "security",
  cybersecurity: "security",
  safety: "security",
  other: "other",
  "other professions": "other",
  education: "education",
  teaching: "education",
  teacher: "education",
  tutoring: "education",
  edtech: "education",
  medical: "medical",
  "medical & health": "medical",
  health: "medical",
  healthcare: "medical",
  nursing: "medical",
  nurse: "medical",
  clinical: "medical",
  hospitality: "hospitality",
  "hospitality & food": "hospitality",
  food: "hospitality",
  travel: "hospitality",
  tourism: "hospitality",
  tasks: "tasks",
  task: "tasks",
  "tasks & gigs": "tasks",
  gig: "tasks",
  gigs: "tasks",
  bounty: "tasks",
  bounties: "tasks",
  microtasks: "tasks",
};

/**
 * Normalizes category IDs, display labels, and common role aliases into canonical
 * ROLE_CATEGORIES IDs (excluding "all"), preserving order and removing duplicates.
 */
export function normalizeCategoryIds(inputs: readonly string[] | string | null | undefined): string[] {
  const list = Array.isArray(inputs)
    ? inputs
    : typeof inputs === "string"
    ? inputs.split(",")
    : [];

  const normalized: string[] = [];
  const seen = new Set<string>();

  for (const raw of list) {
    if (typeof raw !== "string") continue;
    const cleaned = raw.trim().toLowerCase();
    if (!cleaned || cleaned === "all" || cleaned === "all jobs") continue;

    let resolved: string | undefined;
    if (CANONICAL_CATEGORY_IDS.has(cleaned)) {
      resolved = cleaned;
    } else if (CATEGORY_ALIAS_MAP[cleaned]) {
      resolved = CATEGORY_ALIAS_MAP[cleaned];
    } else {
      const catMatch = ROLE_CATEGORIES.find(
        (c) =>
          c.id !== "all" &&
          (c.label.toLowerCase() === cleaned || c.tag.toLowerCase() === cleaned)
      );
      if (catMatch) {
        resolved = catMatch.id;
      } else if (/(developer|software|engineer|coding|fullstack|full-stack|frontend|backend|ai\b|machine learning|data scien)/i.test(cleaned)) {
        resolved = "dev";
      } else if (/(designer|design|ui\/ux|ux|ui|graphic)/i.test(cleaned)) {
        resolved = "design";
      } else if (/(marketing|seo|growth|copywriter|content)/i.test(cleaned)) {
        resolved = "marketing";
      } else if (/(executive|director|vp|chief|c-level)/i.test(cleaned)) {
        resolved = "exec";
      } else if (/(sales|account exec|sdr|bdr|business dev)/i.test(cleaned)) {
        resolved = "sales";
      } else if (/(support|customer service|customer success)/i.test(cleaned)) {
        resolved = "support";
      } else if (/(devops|ops|operations|project manager|product manager|product|sre|sysadmin)/i.test(cleaned)) {
        resolved = "ops";
      } else if (/(finance|accountant|accounting|tax|audit)/i.test(cleaned)) {
        resolved = "finance";
      } else if (/(farm|agricult|agronom)/i.test(cleaned)) {
        resolved = "farming";
      } else if (/(legal|lawyer|attorney|paralegal|compliance|counsel)/i.test(cleaned)) {
        resolved = "legal";
      } else if (/(human resources|\bhr\b|recruit|talent acquisition|people ops)/i.test(cleaned)) {
        resolved = "hr";
      } else if (/(retail|store manager|cashier|merchandis|e-commerce|ecommerce)/i.test(cleaned)) {
        resolved = "retail";
      } else if (/(logistic|supply chain|driver|courier|freight|warehouse|dispatch|aviation|shipping)/i.test(cleaned)) {
        resolved = "logistics";
      } else if (/(construct|real estate|property manager|civil engineer|architect|carpenter|plumber|electrician)/i.test(cleaned)) {
        resolved = "construction";
      } else if (/(scien|biotech|biologist|chemist|laboratory|lab tech|researcher|environmental)/i.test(cleaned)) {
        resolved = "science";
      } else if (/(media|journalis|editor|video|photograph|public relations|broadcast)/i.test(cleaned)) {
        resolved = "media";
      } else if (/(admin|clerical|receptionist|office manager|executive assistant|data entry)/i.test(cleaned)) {
        resolved = "admin";
      } else if (/(security|safety|cybersecurity|guard|law enforcement)/i.test(cleaned)) {
        resolved = "security";
      } else if (/(trade|manufactur|mechanic|welder|machinist|technician)/i.test(cleaned)) {
        resolved = "trades";
      } else if (/(educat|teacher|tutor|instructor)/i.test(cleaned)) {
        resolved = "education";
      } else if (/(medic|health|nurse|clinical|doctor)/i.test(cleaned)) {
        resolved = "medical";
      } else if (/(hospitality|food|chef|hotel|travel)/i.test(cleaned)) {
        resolved = "hospitality";
      } else if (/(task|gig|bounty|rlhf|ugc)/i.test(cleaned)) {
        resolved = "tasks";
      } else if (/(other)/i.test(cleaned)) {
        resolved = "other";
      }
    }

    if (resolved && CANONICAL_CATEGORY_IDS.has(resolved) && !seen.has(resolved)) {
      seen.add(resolved);
      normalized.push(resolved);
    }
  }

  return normalized;
}

export const POPULAR_TAGS = [
  "Agriculture",
  "Farming",
  "Agronomy",
  "Food Production",
  "React",
  "TypeScript",
  "Python",
  "Node.js",
  "Go",
  "Rust",
  "AI / ML",
  "Next.js",
  "Tailwind CSS",
  "Full Stack",
  "Backend",
  "Frontend",
  "PostgreSQL",
  "AWS",
  "GraphQL",
  "Kubernetes",
  "UI/UX",
  "Product Manager",
  "Solidity / Web3",
  "Senior",
  "Staff Engineer",
  "Lead",
  "Supply Chain",
  "Logistics",
];

export const BENEFITS_LIST: BenefitOption[] = [
  { id: "distributed_team", label: "Distributed team", icon: "🌎" },
  { id: "async", label: "Async workflow", icon: "⏰" },
  { id: "401k", label: "401(k) / Pension", icon: "💰" },
  { id: "unlimited_vacation", label: "Unlimited vacation", icon: "🏖" },
  { id: "paid_time_off", label: "Paid time off", icon: "🏖" },
  { id: "4_day_workweek", label: "4 day workweek", icon: "📆" },
  { id: "medical_insurance", label: "Medical insurance", icon: "🚑" },
  { id: "dental_insurance", label: "Dental insurance", icon: "🦷" },
  { id: "vision_insurance", label: "Vision insurance", icon: "🤓" },
  { id: "learning_budget", label: "Learning & books budget", icon: "📚" },
  { id: "home_office_budget", label: "Home office budget", icon: "🖥" },
  { id: "coworking_budget", label: "Coworking space budget", icon: "🏬" },
  { id: "free_gym_membership", label: "Free gym / wellness", icon: "💪" },
  { id: "mental_wellness_budget", label: "Mental wellness budget", icon: "🧘" },
  { id: "company_retreats", label: "Company retreats", icon: "🏔" },
  { id: "equity_compensation", label: "Equity compensation", icon: "📈" },
  { id: "profit_sharing", label: "Profit sharing", icon: "💰" },
  { id: "pay_in_crypto", label: "Pay in crypto option", icon: "🥧" },
  { id: "no_whiteboard", label: "No whiteboard interview", icon: "⬜️" },
  { id: "no_monitoring", label: "No spyware/monitoring", icon: "👀" },
];

export const REGIONS_AND_COUNTRIES = [
  { group: "Regions", items: [
    { code: "Worldwide", name: "Worldwide (Anywhere)", icon: "🌏" },
    { code: "region_NA", name: "North America", icon: "⛰️" },
    { code: "region_EU", name: "Europe", icon: "🇪🇺" },
    { code: "region_LA", name: "Latin America", icon: "💃" },
    { code: "region_AS", name: "Asia", icon: "⛩" },
    { code: "region_OC", name: "Oceania", icon: "🌊" },
    { code: "region_AF", name: "Africa", icon: "🦁" },
    { code: "region_ME", name: "Middle East", icon: "🕌" },
  ]},
  { group: "Top Countries & Hubs", items: [
    { code: "US", name: "United States", icon: "🇺🇸" },
    { code: "UK", name: "United Kingdom", icon: "🇬🇧" },
    { code: "ZA", name: "South Africa", icon: "🇿🇦" },
    { code: "ZW", name: "Zimbabwe", icon: "🇿🇼" },
    { code: "DE", name: "Germany", icon: "🇩🇪" },
    { code: "CA", name: "Canada", icon: "🇨🇦" },
    { code: "AU", name: "Australia", icon: "🇦🇺" },
    { code: "FR", name: "France", icon: "🇫🇷" },
    { code: "NL", name: "Netherlands", icon: "🇳🇱" },
    { code: "ES", name: "Spain", icon: "🇪🇸" },
    { code: "PT", name: "Portugal", icon: "🇵🇹" },
    { code: "NG", name: "Nigeria", icon: "🇳🇬" },
    { code: "KE", name: "Kenya", icon: "🇰🇪" },
    { code: "GH", name: "Ghana", icon: "🇬🇭" },
    { code: "EG", name: "Egypt", icon: "🇪🇬" },
    { code: "IE", name: "Ireland", icon: "🇮🇪" },
    { code: "CH", name: "Switzerland", icon: "🇨🇭" },
    { code: "SE", name: "Sweden", icon: "🇸🇪" },
    { code: "IN", name: "India", icon: "🇮🇳" },
    { code: "SG", name: "Singapore", icon: "🇸🇬" },
    { code: "JP", name: "Japan", icon: "🇯🇵" },
    { code: "BR", name: "Brazil", icon: "🇧🇷" },
    { code: "MX", name: "Mexico", icon: "🇲🇽" },
    { code: "AE", name: "United Arab Emirates", icon: "🇦🇪" },
    { code: "NZ", name: "New Zealand", icon: "🇳🇿" },
  ]},
];

/**
 * Employer job posting pricing and promotional add-on catalog.
 *
 * Designed around a strict one-time payment model (zero recurring subscriptions)
 * to remove cancellation friction and reduce corporate card expense resistance.
 */
export const JOB_POSTING_PRICING = {
  currency: "USD",
  billingType: "one-time" as const,
  basePrice: 249,
  packages: [
    {
      id: "starter",
      name: "Starter Listing",
      price: 249,
      description: "Standard 30-day listing broadcast to 2.5M+ remote workers",
      badge: "Standard",
      isPopular: false,
      includedAddOns: {
        sticky: false,
        highlight: false,
        newsletter: false,
        social: false,
        verifiedBadge: true,
      },
    },
    {
      id: "accelerator",
      name: "Featured Accelerator",
      price: 399,
      description: "Maximum visibility bundle: 30 days pinned sticky, highlighted accent, and newsletter blast",
      badge: "Most Popular",
      isPopular: true,
      includedAddOns: {
        sticky: true,
        highlight: true,
        newsletter: true,
        social: true,
        verifiedBadge: true,
      },
    },
  ],
  addOns: {
    sticky: {
      price: 89,
      title: "Pin to top for 30 days",
      description: "Keep your post pinned at the top of the job board for 30 days (5x more views)",
      badge: "5X VIEWS",
    },
    highlight: {
      price: 49,
      title: "Highlight in coral accent",
      description: "Stand out in vibrant coral background and high-contrast border",
      badge: "STAND OUT",
    },
    newsletter: {
      price: 99,
      title: "Blast to 120,000+ remote workers",
      description: "Included in our weekly remote job newsletter digest (38% open rate)",
      badge: "120K REACH",
    },
    social: {
      price: 69,
      title: "Promote on X/Twitter & LinkedIn",
      description: "Broadcasted to our 250,000+ social followers on Twitter & LinkedIn",
      badge: "VIRAL REACH",
    },
    verifiedBadge: {
      price: 0,
      title: "Verified Company Badge",
      description: "Complimentary verified trust checkmark next to your company logo & name",
      badge: "INCLUDED",
    },
  },
  bundles: [
    { quantity: 1, discount: 0, label: "Single Job Post", pricePerJob: 249, totalPrice: 249 },
    { quantity: 3, discount: 0.20, label: "3-Job Bundle (Save 20%)", pricePerJob: 199, totalPrice: 597 },
    { quantity: 5, discount: 0.30, label: "5-Job Bundle (Save 30%)", pricePerJob: 174, totalPrice: 870 },
    { quantity: 10, discount: 0.40, label: "10-Job Bundle (Save 40%)", pricePerJob: 149, totalPrice: 1490 },
  ],
  guarantee: {
    durationDays: 14,
    minQualifiedApplicants: 5,
    remedyText: "If you do not receive at least 5 qualified applicants within 14 days, we will re-pin your job post to the top for 30 additional days at no charge.",
  },
};
export type CandidatePlanId = "starter" | "weekly" | "monthly" | "lifetime" | "pro_monthly" | "pro_quarterly";

export interface CandidateSubscriptionPlan {
  id: CandidatePlanId;
  name: string;
  price: number;
  interval: "week" | "month" | "lifetime";
  billingType: "subscription" | "one-time";
  billingTerms: string;
  badge?: string;
  isPopular?: boolean;
  description: string;
  features: string[];
}

/**
 * Job seeker candidate subscription and access catalog.
 *
 * Customer-facing candidate plans (simplified):
 * - Weekly ($3.99/week, auto-renews, cancel anytime)
 * - Monthly Pro ($9.99/month, auto-renews, cancel anytime, Most Popular)
 * - Lifetime Access ($29.99 one-time, pay once, never renews)
 *
 * Legacy (not offered in UI; kept for existing purchasers):
 * - 7-Day Starter Pass ($2.99 one-time, never renews)
 * - Candidate Pro Monthly ($12/month, early access + HR emails + AI tailor)
 * - Candidate Pro Quarterly ($29/quarter, save 20%)
 *
 * Backed by a 7-day unconditional money-back refund policy.
 */
export const CANDIDATE_PRICING = {
  currency: "USD",
  plans: {
    starter: {
      id: "starter" as CandidatePlanId,
      name: "7-Day Starter Pass",
      price: 2.99,
      interval: "week" as const,
      billingType: "one-time" as const,
      billingTerms: "$2.99 one-time payment • Never auto-renews • Full 7-day access",
      badge: "Legacy",
      isPopular: false,
      description: "Try full Early Access, unlimited direct ATS links, and verified HR contacts for 7 days with zero subscription commitment.",
      features: [
        "🔥 6-Hour Early Access to fresh roles (<15 applicants)",
        "Unlimited Direct ATS Links (Greenhouse, Lever, Ashby)",
        "📬 Verified HR & Hiring Manager Direct Emails",
        "✨ AI Job Match Score & Resume Tailoring",
        "💳 One-time $2.99 — zero recurring charges",
      ],
    },
    weekly: {
      id: "weekly" as CandidatePlanId,
      name: "Weekly",
      price: 3.99,
      interval: "week" as const,
      billingType: "subscription" as const,
      billingTerms: "$3.99 billed weekly • Auto-renews • Cancel anytime",
      badge: "Flexible",
      isPopular: false,
      description: "Ideal for active applicants conducting a fast job search sprint.",
      features: [
        "🔥 6-Hour Early Access to newly posted roles",
        "Direct ATS Application Links unlocked immediately",
        "Direct Company Careers & 'Hidden Jobs' stream",
        "📬 Unlocked Verified HR & Hiring Manager Emails",
        "✨ 1-Click AI Match Score & Resume Tailoring",
      ],
    },
    monthly: {
      id: "monthly" as CandidatePlanId,
      name: "Monthly Pro",
      price: 9.99,
      interval: "month" as const,
      billingType: "subscription" as const,
      billingTerms: "$9.99 billed monthly • Auto-renews • Cancel anytime",
      badge: "Most Popular",
      isPopular: true,
      description: "Our most popular plan for active candidates through multi-stage interview rounds.",
      features: [
        "🔥 6-Hour Early Access (Beat 500+ applicants)",
        "Direct ATS Application Links unlocked immediately",
        "Direct Company Careers & 'Hidden Jobs' stream",
        "📬 Unlocked Verified HR Contact Emails",
        "✨ 1-Click AI Match & Custom Cover Letters",
        "Remote Salary Negotiation Playbook & Scripts",
      ],
    },
    lifetime: {
      id: "lifetime" as CandidatePlanId,
      name: "Lifetime Access",
      price: 29.99,
      interval: "lifetime" as const,
      billingType: "one-time" as const,
      billingTerms: "$29.99 one-time payment • Never renews • Perpetual access",
      badge: "Best Value",
      isPopular: false,
      description: "Pay once (about 3 months of Monthly Pro) and unlock lifetime remote career access forever.",
      features: [
        "Perpetual access to all current and future features",
        "Direct ATS Application Links unlocked permanently",
        "🔥 Permanent 6-Hour Early Access to all fresh roles",
        "📬 Unlimited Verified HR Contact Emails",
        "✨ Unlimited AI Cover Letter & Resume Generations",
        "Never pay another subscription fee or renewal charge",
      ],
    },
    pro_monthly: {
      id: "pro_monthly" as CandidatePlanId,
      name: "Candidate Pro Monthly",
      price: 12.00,
      interval: "month" as const,
      billingType: "subscription" as const,
      billingTerms: "$12.00 billed monthly • Auto-renews • Cancel anytime",
      badge: "Most Popular",
      isPopular: true,
      description: "6-hour early access, verified HR contact emails, and 1-click AI resume tailoring.",
      features: [
        "🔥 6-Hour Early Access (Beat 500+ applicants)",
        "📬 Direct HR / Hiring Manager verified emails & cold outreach templates",
        "✨ 1-Click AI Match Score & custom tailored cover letters",
        "🚀 Direct ATS application links (Greenhouse, Lever, Ashby)",
        "🔔 Instant real-time job match alerts",
      ],
    },
    pro_quarterly: {
      id: "pro_quarterly" as CandidatePlanId,
      name: "Candidate Pro Quarterly",
      price: 29.00,
      interval: "month" as const,
      billingType: "subscription" as const,
      billingTerms: "$29.00 billed every 3 months • Save 20% • Cancel anytime",
      badge: "Best Value",
      isPopular: false,
      description: "Complete 3-month job search sprint with full Pro features and priority support.",
      features: [
        "🔥 6-Hour Early Access to every verified opening",
        "📬 Full HR Email Unlock & 1-click cold outreach templates",
        "✨ Unlimited AI Resume Tailor & Cover Letter generation",
        "🎯 Both 100% Remote & High-Paying Hybrid roles",
        "💰 Remote & Hybrid Salary Negotiation Playbook ($97 value)",
      ],
    },
  },
  guarantees: {
    refundDays: 7,
    refundText: "7-day unconditional 100% money-back guarantee. Email support@remoteworkdaily.com for an immediate full refund.",
    interviewGuaranteeDays: 60,
    interviewGuaranteeText: "60-day interview guarantee if you do not land at least 2 recruiter screening calls.",
  },
  // Backward compatibility alias
  hunterPass: {
    id: "lifetime" as CandidatePlanId,
    name: "Lifetime Access",
    price: 29.99,
    description: "Perpetual direct ATS application links, 2-hour early-bird alerts, and salary negotiation playbook.",
    billingTerms: "One-time payment • Never auto-renews • Valid for your entire career",
    features: [
      "Direct ATS Application Links unlocked permanently",
      "2-Hour Early-Bird Alerts (Email before public feed)",
      "Remote Salary Negotiation Playbook & Email Scripts ($97 value)",
      "ATS Keyword Analyzer for Markdown Resumes",
    ],
    guarantee: "7-day 100% money-back guarantee + 60-day interview guarantee",
  },
};

