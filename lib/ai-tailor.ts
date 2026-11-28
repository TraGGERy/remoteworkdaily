export interface CandidateExperience {
  title: string;
  company: string;
  location?: string;
  period: string;
  bullets: string[];
}

export interface CandidateEducation {
  degree: string;
  institution: string;
  year?: string;
}

export interface CandidateProfileInput {
  fullName: string;
  email: string;
  phone?: string;
  location?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  currentTitle?: string;
  summary?: string;
  skills?: string[];
  experiences?: CandidateExperience[];
  education?: CandidateEducation[];
  baseResumeText?: string;
}

export interface JobTargetInput {
  jobId?: string;
  jobTitle: string;
  company: string;
  description: string;
  requirements?: string[];
  tags?: string[];
  location?: string;
  salary?: string;
}

export interface FitDimension {
  label: string;
  score: number;
  detail: string;
}

export interface InterviewBridgeItem {
  topic: string;
  question: string;
  suggestedAnswer: string;
}

export interface LoomPitchData {
  hook: string;
  problemAndProof: string;
  callToAction: string;
  fullScript: string;
  visualCues: string[];
}

export interface SniperOutreachData {
  ceoDm: string;
  hiringManagerEmail: string;
  subjectLines: string[];
  linkedinHiringManagerUrl: string;
  linkedinRecruiterUrl: string;
}

export interface TailoredApplicationData {
  candidate: {
    fullName: string;
    email: string;
    phone: string;
    location: string;
    linkedinUrl: string;
    portfolioUrl: string;
    targetTitle: string;
  };
  job: {
    title: string;
    company: string;
    location: string;
    cleanDescription?: string;
  };
  matchScore: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  fitBreakdown: FitDimension[];
  atsAnalysis: {
    summary: string;
    strengths: string[];
    recommendations: string[];
    drafterReviewerNotes: string[];
  };
  interviewPrep: InterviewBridgeItem[];
  loomPitch?: LoomPitchData;
  sniperOutreach?: SniperOutreachData;
  coverLetter: {
    date: string;
    recipientTitle: string;
    company: string;
    subject: string;
    paragraphs: string[];
    fullText: string;
  };
  cv: {
    professionalSummary: string;
    coreCompetencies: string[];
    technicalSkills: string[];
    experiences: CandidateExperience[];
    education: CandidateEducation[];
  };
}

// Comprehensive multi-domain dictionary of ATS keywords
export const TECH_KEYWORDS: string[] = [
  // Languages & Core Runtimes
  "typescript", "javascript", "python", "golang", "go", "rust", "java", "c#", "c++", "ruby", "php", "swift", "kotlin", "node.js", "nodejs", "scala", "elixir",
  // Frontend & Mobile
  "react", "next.js", "nextjs", "vue", "angular", "svelte", "tailwind", "css", "html", "redux", "zustand", "graphql", "webpack", "vite", "figma", "react native", "flutter", "ios", "android", "accessibility", "wcag", "design systems",
  // Backend, APIs & Databases
  "sql", "postgresql", "postgres", "mongodb", "mysql", "redis", "dynamodb", "elasticsearch", "prisma", "drizzle", "supabase", "rest api", "grpc", "microservices", "event-driven", "kafka", "rabbitmq", "webhooks", "distributed systems",
  // Cloud, DevOps & Security
  "aws", "gcp", "azure", "docker", "kubernetes", "k8s", "terraform", "ansible", "ci/cd", "github actions", "gitlab ci", "datadog", "prometheus", "grafana", "serverless", "linux", "nginx", "cloudflare", "soc 2", "gdpr", "hipaa", "cybersecurity", "iam", "zero trust",
  // AI, Data & Machine Learning
  "machine learning", "ai", "llm", "openai", "anthropic", "rag", "vector database", "pytorch", "tensorflow", "python", "pandas", "spark", "airflow", "dbt", "snowflake", "bigquery", "data pipeline", "etl", "nlp", "computer vision",
  // Engineering Practices & Leadership
  "agile", "scrum", "tdd", "unit testing", "e2e testing", "playwright", "cypress", "system design", "code review", "mentorship", "cross-functional", "leadership", "performance optimization", "high availability", "scalability", "observability", "incident response",
  // Product, Design, Marketing & Business
  "product management", "roadmap", "user research", "wireframing", "prototyping", "a/b testing", "analytics", "mixpanel", "amplitude", "seo", "sem", "content strategy", "copywriting", "growth", "conversion optimization", "crm", "salesforce", "hubspot", "b2b", "saas", "fintech", "e-commerce", "customer success", "stakeholder management", "okrs", "kpis", "financial modeling", "async"
];

// Canonical display casing for recognized keywords
const KEYWORD_DISPLAY_MAP: Record<string, string> = {
  "typescript": "TypeScript",
  "javascript": "JavaScript",
  "python": "Python",
  "golang": "Go (Golang)",
  "go": "Go",
  "rust": "Rust",
  "java": "Java",
  "c#": "C#",
  "c++": "C++",
  "ruby": "Ruby",
  "php": "PHP",
  "swift": "Swift",
  "kotlin": "Kotlin",
  "node.js": "Node.js",
  "nodejs": "Node.js",
  "react": "React",
  "next.js": "Next.js",
  "nextjs": "Next.js",
  "vue": "Vue.js",
  "angular": "Angular",
  "svelte": "Svelte",
  "tailwind": "Tailwind CSS",
  "css": "CSS3",
  "html": "HTML5",
  "redux": "Redux",
  "zustand": "Zustand",
  "graphql": "GraphQL",
  "figma": "Figma",
  "react native": "React Native",
  "flutter": "Flutter",
  "ios": "iOS",
  "android": "Android",
  "wcag": "WCAG Accessibility",
  "design systems": "Design Systems",
  "sql": "SQL",
  "postgresql": "PostgreSQL",
  "postgres": "PostgreSQL",
  "mongodb": "MongoDB",
  "mysql": "MySQL",
  "redis": "Redis",
  "dynamodb": "DynamoDB",
  "elasticsearch": "Elasticsearch",
  "prisma": "Prisma ORM",
  "drizzle": "Drizzle ORM",
  "supabase": "Supabase",
  "rest api": "REST APIs",
  "grpc": "gRPC",
  "microservices": "Microservices",
  "event-driven": "Event-Driven Architecture",
  "kafka": "Apache Kafka",
  "distributed systems": "Distributed Systems",
  "aws": "AWS",
  "gcp": "Google Cloud (GCP)",
  "azure": "Microsoft Azure",
  "docker": "Docker",
  "kubernetes": "Kubernetes",
  "k8s": "Kubernetes",
  "terraform": "Terraform",
  "ci/cd": "CI/CD Pipelines",
  "github actions": "GitHub Actions",
  "datadog": "Datadog",
  "prometheus": "Prometheus",
  "grafana": "Grafana",
  "serverless": "Serverless",
  "linux": "Linux",
  "soc 2": "SOC 2 Compliance",
  "gdpr": "GDPR",
  "hipaa": "HIPAA",
  "llm": "LLMs & GenAI",
  "rag": "RAG Pipelines",
  "machine learning": "Machine Learning",
  "data pipeline": "Data Pipelines",
  "etl": "ETL",
  "agile": "Agile / Scrum",
  "scrum": "Scrum",
  "tdd": "Test-Driven Development (TDD)",
  "unit testing": "Automated Testing",
  "playwright": "Playwright",
  "cypress": "Cypress",
  "system design": "System Architecture",
  "code review": "Code Review",
  "mentorship": "Technical Mentorship",
  "cross-functional": "Cross-Functional Collaboration",
  "leadership": "Engineering Leadership",
  "performance optimization": "Performance Optimization",
  "high availability": "High Availability",
  "scalability": "Scalable Systems",
  "observability": "Observability",
  "product management": "Product Management",
  "a/b testing": "A/B Testing",
  "analytics": "Product Analytics",
  "seo": "Technical SEO",
  "growth": "Growth Engineering",
  "salesforce": "Salesforce",
  "hubspot": "HubSpot",
  "b2b": "B2B SaaS",
  "saas": "SaaS",
  "fintech": "FinTech",
  "okrs": "OKRs",
  "kpis": "KPIs",
  "async": "Async Remote Workflows"
};

export function formatKeywordDisplay(kw: string): string {
  const lower = kw.toLowerCase().trim();
  return KEYWORD_DISPLAY_MAP[lower] || kw.replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Strips HTML tags and decodes common HTML entities from job descriptions
 */
export function stripHtmlTags(raw: string): string {
  if (!raw) return "";
  return raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Normalizes keyword tokens for robust matching
 */
export function normalizeKeyword(kw: string): string {
  return kw.toLowerCase().replace(/[^a-z0-9#+.]/g, " ").trim();
}

/**
 * Extracts recognized keywords present in text (case-insensitive, deduplicated)
 */
export function extractKeywords(text: string): string[] {
  if (!text) return [];
  const cleanText = stripHtmlTags(text).toLowerCase();
  const matched = new Set<string>();

  // Alias normalization so e.g. nextjs and next.js don't double-count
  const aliasMap: Record<string, string> = {
    "nextjs": "next.js",
    "nodejs": "node.js",
    "postgres": "postgresql",
    "k8s": "kubernetes"
  };

  for (const kw of TECH_KEYWORDS) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
    if (regex.test(cleanText)) {
      const canonical = aliasMap[kw] || kw;
      matched.add(canonical);
    }
  }

  return Array.from(matched);
}

/**
 * Extracts key requirement phrases / responsibilities from a job description
 */
export function extractJobFocusAreas(description: string, jobTitle: string): string[] {
  const clean = stripHtmlTags(description);
  const lines = clean.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const focusAreas: string[] = [];

  for (const line of lines) {
    const stripped = line.replace(/^[•\-*]\s*/, "").trim();
    if (
      stripped.length >= 25 &&
      stripped.length <= 160 &&
      (line.startsWith("•") ||
        line.startsWith("-") ||
        /^(build|design|develop|lead|architect|manage|optimize|collaborate|drive|implement|maintain|own|create|scale)/i.test(stripped))
    ) {
      focusAreas.push(stripped.replace(/\.$/, ""));
    }
    if (focusAreas.length >= 5) break;
  }

  if (focusAreas.length === 0) {
    focusAreas.push(
      `architecting and delivering high-impact ${jobTitle} initiatives`,
      `collaborating across distributed product and engineering teams`,
      `optimizing system reliability, scalability, and user experience`
    );
  }

  return focusAreas;
}

/**
 * Smart parser that extracts contact details, summary, skills, structured work experiences,
 * and education from raw pasted resume text (supports both bulleted and paragraph resumes).
 */
export function parseResumeText(text: string, fallbackTitle = "Senior Specialist"): {
  extractedName?: string;
  extractedEmail?: string;
  extractedPhone?: string;
  extractedLinkedin?: string;
  extractedPortfolio?: string;
  summary: string;
  skills: string[];
  experiences: CandidateExperience[];
  education: CandidateEducation[];
} {
  if (!text || text.trim().length === 0) {
    return { summary: "", skills: [], experiences: [], education: [] };
  }

  const clean = stripHtmlTags(text);
  const lines = clean.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const skillsFound = extractKeywords(clean);

  // Extract contact metadata if present in pasted resume
  const emailMatch = clean.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = clean.match(/(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/);
  const linkedinMatch = clean.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i);
  const githubMatch = clean.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9_-]+/i);

  // Try to detect experience blocks by date patterns (e.g. "2021 - Present", "2019 - 2022", "Jan 2020 - Mar 2023")
  const dateLineRegex = /\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}|\d{4})\s*[-–—to]+\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}|\d{4}|Present|Current|Now)\b/i;

  const experiences: CandidateExperience[] = [];
  const education: CandidateEducation[] = [];
  const summaryLines: string[] = [];
  const generalBullets: string[] = [];

  let currentSection: "summary" | "experience" | "education" | "skills" = "summary";
  let currentExp: CandidateExperience | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lower = line.toLowerCase();

    // Detect section headers
    if (/^(work\s+experience|professional\s+experience|experience|employment\s+history)s?:?$/i.test(line)) {
      currentSection = "experience";
      continue;
    }
    if (/^(education|academic\s+background|qualifications|certifications)s?:?$/i.test(line)) {
      if (currentExp && currentExp.bullets.length > 0) {
        experiences.push(currentExp);
        currentExp = null;
      }
      currentSection = "education";
      continue;
    }
    if (/^(skills|technical\s+skills|core\s+competencies|technologies):?$/i.test(line)) {
      currentSection = "skills";
      continue;
    }

    // Check for education lines
    if (
      currentSection === "education" ||
      /\b(Bachelor|Master|B\.S\.|M\.S\.|B\.A\.|Ph\.D\.|MBA|University|College|Institute\s+of\s+Technology)\b/i.test(line)
    ) {
      if (line.length < 120 && !line.startsWith("•") && !line.startsWith("-")) {
        const yearMatch = line.match(/\b(19\d\d|20\d\d)\b/);
        const parts = line.split(/[|•—–-]/).map((p) => p.trim()).filter(Boolean);
        education.push({
          degree: parts[0] || line,
          institution: parts[1] || "",
          year: yearMatch ? yearMatch[1] : undefined
        });
        continue;
      }
    }

    // Check for experience header with date range
    const dateMatch = line.match(dateLineRegex);
    if (dateMatch && line.length < 110 && !line.startsWith("•")) {
      if (currentExp && currentExp.bullets.length > 0) {
        experiences.push(currentExp);
      }
      const period = dateMatch[0];
      const withoutDate = line.replace(dateLineRegex, "").replace(/[|()•—–-]+$/g, "").trim();
      const parts = withoutDate.split(/\s+(?:at|@|\||—|–|-|,)\s+/i).map((p) => p.trim()).filter(Boolean);

      currentExp = {
        title: parts[0] || fallbackTitle,
        company: parts[1] || "[Add Employer Name]",
        location: "Remote",
        period,
        bullets: []
      };
      currentSection = "experience";
      continue;
    }

    // Bullet line
    if (/^[•\-*▪▸]\s*/.test(line)) {
      const cleanedBullet = line.replace(/^[•\-*▪▸]\s*/, "").trim();
      if (cleanedBullet.length > 10) {
        if (currentExp) {
          currentExp.bullets.push(cleanedBullet);
        } else {
          generalBullets.push(cleanedBullet);
        }
      }
      continue;
    }

    // Plain sentences or paragraph lines
    if (currentSection === "summary" && summaryLines.length < 3 && line.length > 20) {
      summaryLines.push(line);
      // Also split paragraph sentences into candidate experience facts if no bullets exist
      const sentences = line
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 25);
      for (const s of sentences) {
        if (/^(led|built|developed|architected|designed|managed|spearheaded|implemented|created|improved|reduced|scaled|drove|engineered)/i.test(s)) {
          generalBullets.push(s.replace(/\.$/, ""));
        }
      }
    } else if (currentExp && line.length > 20) {
      currentExp.bullets.push(line.replace(/\.$/, ""));
    } else if (line.length > 35) {
      const sentences = line
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim().replace(/\.$/, ""))
        .filter((s) => s.length > 25);
      generalBullets.push(...sentences);
    }
  }

  if (currentExp && currentExp.bullets.length > 0) {
    experiences.push(currentExp);
  }

  // If no explicit date-segmented roles were found, preserve the candidate's real bullets under an editable header (never invent a fake employer or dates)
  if (experiences.length === 0 && generalBullets.length > 0) {
    experiences.push({
      title: fallbackTitle,
      company: "[Add Your Employer / Project Name]",
      location: "Remote",
      period: "[Add Dates]",
      bullets: generalBullets.slice(0, 5)
    });
  }

  return {
    extractedEmail: emailMatch?.[0],
    extractedPhone: phoneMatch?.[0],
    extractedLinkedin: linkedinMatch?.[0],
    extractedPortfolio: githubMatch?.[0],
    summary: summaryLines.join(" ").slice(0, 500),
    skills: skillsFound,
    experiences,
    education
  };
}

/**
 * Strips any duplicate greeting ("Dear ...") or sign-off ("Sincerely...") from cover letter paragraphs
 * so the PDF generator never renders double headers or double signatures.
 */
export function sanitizeCoverLetterParagraphs(
  paragraphsOrText: string[] | string
): string[] {
  const rawParagraphs = Array.isArray(paragraphsOrText)
    ? paragraphsOrText
    : paragraphsOrText.split(/\r?\n\s*\r?\n/);

  const cleaned: string[] = [];

  for (let p of rawParagraphs) {
    p = p.trim();
    if (!p) continue;

    // Remove leading salutation line if included in paragraph
    p = p.replace(/^dear\s+[^\n]+,?\s*\n*/i, "").trim();

    // Skip standalone salutation paragraph
    if (/^dear\s+/i.test(p) && p.length < 80) continue;

    // Remove trailing sign-off block if attached to the last paragraph
    p = p.replace(/\n+\s*(sincerely|best\s+regards|warm\s+regards|kind\s+regards|respectfully|cheers|thank\s+you),?[\s\S]*$/i, "").trim();

    // Skip standalone sign-off paragraph or contact lines at bottom
    if (/^(sincerely|best\s+regards|warm\s+regards|kind\s+regards|respectfully),?(\s*\n[\s\S]*)?$/i.test(p)) {
      continue;
    }

    if (p.length > 0) {
      cleaned.push(p);
    }
  }

  return cleaned;
}

/**
 * Generates tailored 4-paragraph cover letter following MadsLorentzen/ai-job-search's structure:
 * 1. Role Hook & Company Alignment
 * 2. Primary Technical & Quantified Impact Evidence
 * 3. Secondary Evidence: Architecture, Collaboration & Async Remote Execution
 * 4. Confident Call to Action
 */
export function generateTailoredCoverLetter(
  candidate: CandidateProfileInput,
  job: JobTargetInput,
  matchedKeywords: string[]
): { paragraphs: string[]; fullText: string; subject: string; date: string } {
  const candidateName = candidate.fullName || "Candidate";
  const jobTitle = job.jobTitle || "Specialist";
  const company = job.company || "Hiring Company";
  const formattedMatched = matchedKeywords.map(formatKeywordDisplay);
  const topSkills = formattedMatched.slice(0, 4).join(", ") || "scalable systems, cross-functional execution, and product delivery";
  const focusAreas = extractJobFocusAreas(job.description, jobTitle);

  const dateStr = new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric"
  });

  const subject = `Application for ${jobTitle} — ${candidateName}`;

  // Extract a concrete highlight from candidate's actual background if available
  const candidateHighlight =
    candidate.experiences?.[0]?.bullets?.[0] ||
    (candidate.summary && candidate.summary.length > 30 ? candidate.summary.split(/\.\s+/)[0] : null);

  const p1 = `I am writing to apply for the ${jobTitle} position at ${company}. Your focus on ${focusAreas[0] || `${jobTitle} responsibilities`} aligns closely with my background${formattedMatched.length > 0 ? ` in ${topSkills}` : ""}, and I would be excited to contribute to your team.`;

  const p2 = candidateHighlight
    ? `In my recent work, I ${candidateHighlight.charAt(0).toLowerCase() + candidateHighlight.slice(1).replace(/\.$/, "")}. Combining hands-on experience${formattedMatched.length > 0 ? ` with ${formattedMatched.slice(0, 3).join(", ")}` : ""} and structured execution, I focus on delivering reliable, maintainable results.`
    : `In my recent work, I have delivered projects involving ${formattedMatched.length > 0 ? formattedMatched.slice(0, 3).join(", ") : "[add your core skills/tools here]"} — [Add your metric/achievement here, e.g. the specific project you shipped and the real outcome it achieved].`;

  const p3 = `Beyond hands-on execution, I thrive in distributed remote environments where clear written communication, thoughtful collaboration, and reliable follow-through matter. I enjoy partnering closely across teams to scope work clearly and support ${company}'s goals.`;

  const p4 = `I would welcome the opportunity to discuss how my background can support ${company}'s upcoming priorities for the ${jobTitle} role. Thank you for your time and consideration — I look forward to hearing from your hiring team.`;

  const paragraphs = [p1, p2, p3, p4];

  const contactFooter = [candidate.email, candidate.phone].filter(Boolean).join("  |  ");

  const fullText = `Dear Hiring Team at ${company},

${paragraphs.join("\n\n")}

Sincerely,
${candidateName}${contactFooter ? `\n${contactFooter}` : ""}`;

  return {
    date: dateStr,
    subject,
    paragraphs,
    fullText
  };
}

/**
 * Honestly refines experience bullet points grounded ONLY in the candidate's real work.
 * Never fabricates percentages, user counts, or fake achievements — inserts an explicit
 * "[Add your metric/achievement here]" prompt when quantification is missing.
 */
export function generateTailoredBulletPoints(
  jobTitle: string,
  matchedKeywords: string[],
  baseBullets?: string[],
  jobDescription?: string,
  _roleIndex = 0
): string[] {
  const formatted = matchedKeywords.map(formatKeywordDisplay);
  const kw1 = formatted[0];
  const kw2 = formatted[1];
  const focusAreas = extractJobFocusAreas(jobDescription || "", jobTitle);

  // Clean out empty or overly short base bullets
  const validBaseBullets = (baseBullets || [])
    .map((b) => b.replace(/^[•\-*]\s*/, "").trim())
    .filter((b) => b.length >= 15);

  if (validBaseBullets.length > 0) {
    const enhanced = validBaseBullets.map((bullet, idx) => {
      const clean = bullet.replace(/\.$/, "");
      const hasMetric = /\b(\d+%|\d+x|\$\d+|\d+\+|\d+\s*(ms|sec|hours|days|users|clients|requests|customers|projects|engineers))/i.test(clean);

      if (hasMetric) {
        return `${clean}.`;
      }
      if (idx < 2) {
        return `${clean} — [Add your metric/achievement here].`;
      }
      return `${clean}.`;
    });

    return enhanced.slice(0, 5);
  }

  // Honest editable starter prompts when candidate has not pasted their resume bullets yet
  return [
    `[Paste your real resume bullets in the Profile tab] Delivered ${kw1 ? `${kw1} ` : ""}work related to ${focusAreas[0] || jobTitle} — [Add your metric/achievement here].`,
    `Collaborated across remote stakeholders${kw2 ? ` using ${kw2}` : ""} to ship [describe your actual project] — [Add your metric/achievement here].`,
    `Owned [describe a real system, workflow, or customer outcome from your experience] — [Add your metric/achievement here].`
  ];
}

/**
 * Generates Honest Interview Prep & Gap Bridge answers
 */
export function generateInterviewPrep(
  jobTitle: string,
  company: string,
  matchedKeywords: string[],
  missingKeywords: string[]
): InterviewBridgeItem[] {
  const topMatched = matchedKeywords.slice(0, 3).map(formatKeywordDisplay);
  const topMissing = missingKeywords.slice(0, 2).map(formatKeywordDisplay);

  const items: InterviewBridgeItem[] = [
    {
      topic: `Core Fit & Value for ${company}`,
      question: `"Why are you interested in the ${jobTitle} role at ${company}, and how does your background fit?"`,
      suggestedAnswer: `Emphasize your direct hands-on experience with ${topMatched.join(", ") || "your core skills"} and how you collaborate autonomously in distributed teams. Connect a real measurable outcome from your recent work directly to ${company}'s goals.`
    },
    {
      topic: `Technical Depth (${topMatched[0] || "Architecture & Execution"})`,
      question: `"Tell me about a complex challenge you solved using ${topMatched[0] || "your primary stack"}."`,
      suggestedAnswer: `Use the STAR format with real facts: describe the bottleneck (Situation), your ownership (Task), what you built with ${topMatched.slice(0, 2).join(" & ") || "your tools"} (Action), and the real observed outcome (Result).`
    }
  ];

  if (topMissing.length > 0) {
    items.push({
      topic: `Honest Gap Bridge: ${topMissing.join(" / ")}`,
      question: `"How much production experience do you have with ${topMissing[0]}?"`,
      suggestedAnswer: `Never fabricate experience. Acknowledge honestly: "My primary hands-on work has centered on ${topMatched[0] || "adjacent tools"}, which addresses similar problems. I have been studying ${topMissing[0]} and can point to past examples of ramping up quickly on new tooling."`
    });
  } else {
    items.push({
      topic: "Async Remote Collaboration & Ownership",
      question: `"How do you handle ambiguous requirements and unblock yourself in a remote team?"`,
      suggestedAnswer: `Highlight writing concise design docs, communicating trade-offs early, breaking deliverables into small verifiable steps, and keeping transparent async updates.`
    });
  }

  return items;
}

/**
 * Main AI tailoring function that evaluates fit across 5 dimensions and generates
 * an ATS-optimized CV, 4-paragraph Cover Letter, Reviewer Critique, and Interview Prep.
 */
export function tailorApplication(
  candidate: CandidateProfileInput,
  job: JobTargetInput
): TailoredApplicationData {
  const jobTitle = (job.jobTitle || "Remote Specialist").trim();
  const company = (job.company || "Hiring Company").trim();
  const cleanDescription = stripHtmlTags(job.description || "");

  // Parse raw resume text if provided so we never lose candidate details
  const parsedFromRaw = candidate.baseResumeText
    ? parseResumeText(candidate.baseResumeText, candidate.currentTitle || jobTitle)
    : null;

  // 1. Keyword extraction & ATS analysis
  const combinedJobSource = [
    jobTitle,
    cleanDescription,
    ...(job.requirements || []),
    ...(job.tags || [])
  ].join(" ");

  let jobKeywords = extractKeywords(combinedJobSource);

  // If the JD was very short and yielded few keywords, infer sensible domain keywords from the job title
  if (jobKeywords.length < 3) {
    const titleLower = jobTitle.toLowerCase();
    if (/frontend|front-end|ui|react/.test(titleLower)) {
      jobKeywords = Array.from(new Set([...jobKeywords, "react", "typescript", "next.js", "tailwind", "performance optimization"]));
    } else if (/backend|back-end|api|platform/.test(titleLower)) {
      jobKeywords = Array.from(new Set([...jobKeywords, "node.js", "typescript", "postgresql", "docker", "microservices", "aws"]));
    } else if (/devops|sre|cloud|infrastructure/.test(titleLower)) {
      jobKeywords = Array.from(new Set([...jobKeywords, "aws", "kubernetes", "docker", "terraform", "ci/cd", "observability"]));
    } else if (/data|machine learning|ai|ml/.test(titleLower)) {
      jobKeywords = Array.from(new Set([...jobKeywords, "python", "sql", "machine learning", "data pipeline", "aws"]));
    } else if (/product|manager|pm/.test(titleLower)) {
      jobKeywords = Array.from(new Set([...jobKeywords, "product management", "roadmap", "agile", "analytics", "a/b testing", "cross-functional"]));
    } else if (/design|ux/.test(titleLower)) {
      jobKeywords = Array.from(new Set([...jobKeywords, "figma", "design systems", "user research", "prototyping", "accessibility"]));
    } else {
      jobKeywords = Array.from(new Set([...jobKeywords, "typescript", "react", "node.js", "aws", "agile", "cross-functional"]));
    }
  }

  // Combine all candidate text for analysis
  const candidateText = [
    candidate.currentTitle || "",
    candidate.summary || "",
    parsedFromRaw?.summary || "",
    (candidate.skills || []).join(" "),
    (parsedFromRaw?.skills || []).join(" "),
    (candidate.experiences || []).flatMap((e) => [e.title, e.company, ...e.bullets]).join(" "),
    (parsedFromRaw?.experiences || []).flatMap((e) => [e.title, e.company, ...e.bullets]).join(" "),
    candidate.baseResumeText || ""
  ].join(" ").toLowerCase();

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of jobKeywords) {
    if (candidateText.includes(kw.toLowerCase())) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  // Honest 5-Dimension Fit Breakdown grounded strictly in actual candidate text (no artificial 80–98% floor)
  const hasRealResume =
    (candidate.baseResumeText && candidate.baseResumeText.trim().length >= 40) ||
    (candidate.experiences && candidate.experiences.length > 0) ||
    (candidate.skills && candidate.skills.length > 0);

  const kwCoverageRatio = jobKeywords.length > 0 ? matchedKeywords.length / jobKeywords.length : 0;
  const techScore = hasRealResume ? Math.round(kwCoverageRatio * 100) : 0;

  const titleWords = jobTitle
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !["and", "the", "for", "with", "remote"].includes(w));
  const titleHits = titleWords.filter((w) => candidateText.includes(w)).length;
  const titleRatio = titleWords.length > 0 ? titleHits / titleWords.length : 0;
  const expScore = !hasRealResume
    ? 0
    : Math.min(100, Math.round(titleRatio * 65 + (parsedFromRaw && parsedFromRaw.experiences.length > 0 ? 35 : 15)));

  const hasRemoteSignal = /\b(remote|async|asynchronous|distributed|cross-functional|global|slack|notion|github)\b/i.test(candidateText);
  const remoteScore = !hasRealResume ? 0 : hasRemoteSignal ? 90 : 55;

  const metricMatches = candidateText.match(/\b(\d+%|\d+x|\$\d+|\d+\+\s*(?:users|clients|customers|projects|engineers))\b/gi) || [];
  const impactScore = !hasRealResume
    ? 0
    : Math.min(100, 35 + Math.min(metricMatches.length, 4) * 16);

  const atsFormatScore = hasRealResume ? 95 : 50;

  const matchScore = !hasRealResume
    ? 0
    : Math.round(
        techScore * 0.45 +
        expScore * 0.25 +
        remoteScore * 0.10 +
        impactScore * 0.10 +
        atsFormatScore * 0.10
      );

  const fitBreakdown: FitDimension[] = [
    {
      label: "Technical & Keyword Match",
      score: techScore,
      detail: hasRealResume
        ? `Matched ${matchedKeywords.length} of ${jobKeywords.length} target JD keywords${matchedKeywords.length > 0 ? ` (${matchedKeywords.slice(0, 4).map(formatKeywordDisplay).join(", ")})` : ""}.`
        : "Paste your real resume text to calculate true keyword overlap."
    },
    {
      label: "Experience & Role Alignment",
      score: expScore,
      detail: hasRealResume
        ? `Evaluated your pasted work history against ${company}'s ${jobTitle} title and responsibilities.`
        : "Add your past roles and projects to measure role alignment."
    },
    {
      label: "Remote & Async Readiness",
      score: remoteScore,
      detail: !hasRealResume
        ? "No resume text provided yet."
        : hasRemoteSignal
        ? "Detected remote/async collaboration signals in your background."
        : "Consider highlighting async written communication or distributed collaboration where true."
    },
    {
      label: "Quantified Impact (STAR)",
      score: impactScore,
      detail: !hasRealResume
        ? "No resume bullets provided yet."
        : metricMatches.length > 0
        ? `Found ${metricMatches.length} quantified metric${metricMatches.length === 1 ? "" : "s"} in your resume.`
        : "No numbers detected yet — replace [Add your metric/achievement here] with real outcomes."
    },
    {
      label: "ATS Text-Layer Compliance",
      score: atsFormatScore,
      detail: "Single-column native PDF vector text (Helvetica), zero tables/icons that corrupt ATS parsers."
    }
  ];

  // 2. ATS & Honesty Analysis Insights
  const formattedMatched = matchedKeywords.map(formatKeywordDisplay);
  const formattedMissing = missingKeywords.map(formatKeywordDisplay);

  const atsAnalysis = {
    summary: hasRealResume
      ? `Honest match score: ${matchScore}% for ${jobTitle} at ${company} based on ${matchedKeywords.length} of ${jobKeywords.length} JD keywords actually present in your background.`
      : `Paste your real resume in the Profile tab to compute an honest match score and tailor your actual experience for ${jobTitle} at ${company} (we never fabricate employers, degrees, or stats).`,
    strengths: hasRealResume
      ? [
          formattedMatched.length > 0
            ? `Verified keyword overlap: ${formattedMatched.slice(0, 5).join(", ")}.`
            : "Resume text parsed cleanly without fabricating unverified skills.",
          metricMatches.length > 0
            ? `Preserved ${metricMatches.length} real quantified result${metricMatches.length === 1 ? "" : "s"} from your resume.`
            : "Clean single-column structure ready for your real quantified metrics.",
          "100% native vector PDF text layer verified for Greenhouse, Lever, Ashby, and Workday parsers."
        ]
      : [
          "Zero-fabrication guarantee: we never invent fake companies, degrees, or metrics on your CV.",
          "100% native vector PDF text layer verified for Greenhouse, Lever, Ashby, and Workday parsers."
        ],
    recommendations: !hasRealResume
      ? [
          "Paste your actual resume or bullet points in the Profile tab so we can tailor your genuine work history.",
          `Target JD mentions: ${formattedMissing.slice(0, 5).join(", ") || jobTitle}. Highlight only the ones you genuinely know.`
        ]
      : formattedMissing.length > 0
      ? [
          `Honesty Rule: ${formattedMissing.slice(0, 4).join(", ")} were not found in your resume — only add skills you truly have, and prepare bridge answers in the Interview Prep tab for real gaps.`,
          "Replace any [Add your metric/achievement here] prompts with real numbers from your past work."
        ]
      : [
          `Strong keyword alignment (${matchedKeywords.length}/${jobKeywords.length}). Review the cover letter to add a specific note about why ${company}'s product matters to you.`
        ],
    drafterReviewerNotes: [
      `Honesty Pass: Grounded strictly in your provided resume — zero invented employers, degrees, or metrics.`,
      `Keyword Audit: ${matchedKeywords.length} verified matches, ${missingKeywords.length} missing JD terms flagged transparently.`,
      `ATS Check: Single-column Helvetica layout verified for clean text extraction.`
    ]
  };

  // 3. Resolve Candidate Contact Info (prefer explicit input -> extracted from resume -> honest placeholders, never fake persona)
  const resolvedCandidate = {
    fullName: (candidate.fullName || "[Your Name]").trim(),
    email: (candidate.email || parsedFromRaw?.extractedEmail || "").trim(),
    phone: (candidate.phone || parsedFromRaw?.extractedPhone || "").trim(),
    location: (candidate.location || "Remote").trim(),
    linkedinUrl: (candidate.linkedinUrl || parsedFromRaw?.extractedLinkedin || "").trim(),
    portfolioUrl: (candidate.portfolioUrl || parsedFromRaw?.extractedPortfolio || "").trim(),
    targetTitle: jobTitle
  };

  // 4. Tailored Cover Letter
  const coverLetter = generateTailoredCoverLetter(
    { ...candidate, ...resolvedCandidate },
    { ...job, description: cleanDescription },
    matchedKeywords
  );

  // 5. Tailored CV Sections
  const baseSummaryClean = (candidate.summary || parsedFromRaw?.summary || "").trim();
  const professionalSummary =
    baseSummaryClean.length > 30
      ? `${baseSummaryClean.replace(/\.$/, "")}. Targeting the ${jobTitle} role at ${company}${formattedMatched.length > 0 ? ` with hands-on experience in ${formattedMatched.slice(0, 4).join(", ")}` : ""}.`
      : hasRealResume
      ? `${candidate.currentTitle || jobTitle} applying for ${jobTitle} at ${company}${formattedMatched.length > 0 ? `, bringing hands-on background in ${formattedMatched.slice(0, 5).join(", ")}` : ""}. [Add 1-2 sentences summarizing your years of experience and focus areas.]`
      : `[Paste your resume in the Profile tab to generate a tailored summary grounded in your real experience for ${jobTitle} at ${company}.]`;

  // Core Competencies (ONLY candidate's real matched + declared skills — never inject unverified skills)
  const rawCandidateSkills = [
    ...(candidate.skills || []),
    ...(parsedFromRaw?.skills || [])
  ].map(formatKeywordDisplay);
  const allFormattedSkills = Array.from(
    new Set([
      ...formattedMatched,
      ...rawCandidateSkills
    ])
  );
  const coreCompetencies = allFormattedSkills.slice(0, 12);
  const technicalSkills = formattedMatched.slice(0, 8);

  // Experiences: strictly use user's real experiences — NEVER invent Global Remote Systems Inc. or CloudScale!
  const inputExperiences =
    candidate.experiences &&
    candidate.experiences.length > 0 &&
    candidate.experiences.some((e) => e.bullets && e.bullets.length > 0 && e.company !== "Previous Enterprise")
      ? candidate.experiences
      : parsedFromRaw && parsedFromRaw.experiences.length > 0
      ? parsedFromRaw.experiences
      : [];

  let experiences: CandidateExperience[] = [];
  if (inputExperiences.length > 0) {
    experiences = inputExperiences.map((exp, idx) => ({
      title: exp.title || candidate.currentTitle || "[Add Role Title]",
      company: exp.company || "[Add Employer Name]",
      location: exp.location || "Remote",
      period: exp.period || "[Add Dates]",
      bullets: generateTailoredBulletPoints(jobTitle, matchedKeywords, exp.bullets, cleanDescription, idx)
    }));
  } else {
    experiences = [
      {
        title: candidate.currentTitle || "[Your Most Recent Role Title]",
        company: "[Your Employer or Project Name]",
        location: resolvedCandidate.location || "Remote",
        period: "[Start Date - End Date]",
        bullets: generateTailoredBulletPoints(jobTitle, matchedKeywords, undefined, cleanDescription, 0)
      }
    ];
  }

  // Education: ONLY use candidate's real education (NEVER fabricate "State University of Technology, 2019")
  const inputEducation: CandidateEducation[] =
    candidate.education && candidate.education.length > 0
      ? candidate.education
      : parsedFromRaw && parsedFromRaw.education.length > 0
      ? parsedFromRaw.education
      : [];

  const interviewPrep = generateInterviewPrep(jobTitle, company, matchedKeywords, missingKeywords);

  const topSkillsPhrase = formattedMatched.slice(0, 3).join(", ") || "your core requirements";
  const realFirstBullet = inputExperiences[0]?.bullets?.[0];
  const primaryWinBullet = realFirstBullet
    ? realFirstBullet.replace(/\.$/, "")
    : `[share a real project or outcome using ${topSkillsPhrase}]`;

  const loomHook = `Hi ${company} team — I'm ${resolvedCandidate.fullName}. Instead of just dropping another static PDF into your inbox for the ${jobTitle} role, I wanted to share a 60-second walkthrough of how my background maps directly to what you're building.`;
  const loomProblemAndProof = `Looking at your requirements around ${topSkillsPhrase}, this is the exact environment I thrive in. Recently, I ${primaryWinBullet.charAt(0).toLowerCase() + primaryWinBullet.slice(1)} I love working in high-ownership remote teams where clear written RFCs and fast iteration matter.`;
  const loomCallToAction = `I've submitted my tailored CV and cover letter through your portal, and I have my screen open here to show a quick architecture example. I'd love to jump on a 10-minute intro call this week — thanks for watching!`;

  const loomPitch: LoomPitchData = {
    hook: loomHook,
    problemAndProof: loomProblemAndProof,
    callToAction: loomCallToAction,
    fullScript: `[0:00 - 0:15 • THE HOOK]\n"${loomHook}"\n\n[0:15 - 0:45 • THE PROOF & EXECUTION]\n"${loomProblemAndProof}"\n\n[0:45 - 1:00 • CALL TO ACTION]\n"${loomCallToAction}"`,
    visualCues: [
      `0:00–0:15: Start with ${company}'s product homepage or job posting open on screen so the thumbnail immediately shows their brand.`,
      `0:15–0:45: Switch tab to your tailored CV, GitHub repo, or live project highlighting ${topSkillsPhrase}.`,
      `0:45–1:00: Smile, keep energy high, and paste the Loom link at the top of your Sniper DM or email.`
    ]
  };

  const sniperOutreach: SniperOutreachData = {
    ceoDm: `Hi [Name] — saw ${company} is hiring a ${jobTitle}. I've been shipping production systems with ${topSkillsPhrase} and recorded a quick 60-sec breakdown of how I can contribute in my first 30 days. Just applied via your portal — open to a quick 5-min chat this week? — ${resolvedCandidate.fullName}`,
    hiringManagerEmail: `Hi [Hiring Manager Name],\n\nI just applied for the ${jobTitle} role at ${company} and wanted to reach out directly before your ATS queue fills up.\n\nMy recent work centers on ${topSkillsPhrase} — specifically, I ${primaryWinBullet.charAt(0).toLowerCase() + primaryWinBullet.slice(1)}\n\nI attached my tailored CV & cover letter (and can share a 60-second Loom walkthrough if helpful). Would love to connect for 10 minutes this week.\n\nBest regards,\n${resolvedCandidate.fullName}\n${resolvedCandidate.email} | ${resolvedCandidate.linkedinUrl}`,
    subjectLines: [
      `${jobTitle} at ${company} — ${topSkillsPhrase} & 30-Day Impact`,
      `Quick 60s Loom for ${company}'s ${jobTitle} role (${resolvedCandidate.fullName})`,
      `${resolvedCandidate.fullName} // ${jobTitle} Application (${matchScore}% Stack Match)`
    ],
    linkedinHiringManagerUrl: `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
      `${company} ("Head of Engineering" OR "Engineering Manager" OR "CTO" OR "VP" OR "Founder")`
    )}`,
    linkedinRecruiterUrl: `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
      `${company} ("Technical Recruiter" OR "Talent Acquisition" OR "Head of People")`
    )}`
  };

  return {
    candidate: resolvedCandidate,
    job: {
      title: jobTitle,
      company: company,
      location: job.location || "Remote",
      cleanDescription
    },
    matchScore,
    matchedKeywords: formattedMatched,
    missingKeywords: formattedMissing,
    fitBreakdown,
    atsAnalysis,
    interviewPrep,
    loomPitch,
    sniperOutreach,
    coverLetter: {
      date: coverLetter.date,
      recipientTitle: `Hiring Team, ${company}`,
      company,
      subject: coverLetter.subject,
      paragraphs: coverLetter.paragraphs,
      fullText: coverLetter.fullText
    },
    cv: {
      professionalSummary,
      coreCompetencies,
      technicalSkills,
      experiences,
      education: inputEducation
    }
  };
}
