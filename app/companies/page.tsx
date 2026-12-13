import { Metadata } from "next";
import Link from "next/link";
import { getTopCompanies, getAllJobs } from "@/lib/jobs-repository";
import { maskCompanyName } from "@/lib/job-sanitizer";
import {
  Building2,
  ArrowLeft,
} from "lucide-react";
import { CompanyNameGate } from "@/components/job-board/company-name-gate";

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://remoteworkdaily.com";

export const metadata: Metadata = {
  title: "Top Remote Companies Hiring in 2026 | Verified Employer Directory",
  description:
    "Explore the official directory of top remote-first companies hiring worldwide. Discover verified open positions at Stripe, OpenAI, GitLab, Elastic, and hundreds more with 100% transparent pay.",
  alternates: {
    canonical: `${SITE_URL}/companies`,
  },
  openGraph: {
    title: "Top Remote Companies Hiring in 2026 | Remote Work Daily",
    description:
      "Directory of verified remote employers with direct ATS links and transparent salary bands.",
    url: `${SITE_URL}/companies`,
    siteName: "Remote Work Daily",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Remote Companies Directory (2026) | Remote Work Daily",
    description: "Browse verified remote companies with transparent salary disclosures.",
  },
};

export const revalidate = 86400;

export default function CompaniesDirectoryPage() {
  const topCompanies = getTopCompanies(120);
  const allJobs = getAllJobs();

  const companySampleJobIdMap = new Map<string, string>();
  for (const job of allJobs) {
    const slug =
      job.companySlug ||
      (job.company || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    if (slug && !companySampleJobIdMap.has(slug)) {
      companySampleJobIdMap.set(slug, job.id);
    }
  }

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Remote Jobs",
        item: SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Companies",
        item: `${SITE_URL}/companies`,
      },
    ],
  };

  const itemListSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Top Remote Companies Hiring",
    description: "Verified remote-first tech companies hiring worldwide.",
    itemListElement: topCompanies.slice(0, 30).map((c, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: c.name,
      url: `${SITE_URL}/companies/${c.slug}`,
    })),
  };

  return (
    <main className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 py-10 px-4 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }}
      />

      <div className="max-w-7xl mx-auto">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-neutral-600 dark:text-neutral-400 hover:text-[#FF4742] dark:hover:text-[#FF4742] transition-colors mb-6 group"
        >
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
          <span>All Remote Jobs</span>
        </Link>

        {/* Directory Header */}
        <header className="mb-10 text-center sm:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-red-50 dark:bg-red-950/60 text-[#FF4742] border border-red-200 dark:border-red-900/60 mb-3">
            <Building2 className="w-3.5 h-3.5" />
            <span>Verified Remote Employers</span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-neutral-900 dark:text-white leading-[1.15]">
            Remote Companies Directory
          </h1>

          <p className="mt-3 text-base sm:text-lg text-neutral-600 dark:text-neutral-300 max-w-3xl leading-relaxed">
            Discover verified companies actively hiring remote talent across engineering, product, design, and operations.
            Every company listed posts verified compensation and links directly to their official careers portal.
          </p>

          <div className="flex flex-wrap items-center gap-4 mt-4 pt-4 border-t border-neutral-200 dark:border-neutral-800 text-xs sm:text-sm">
            <span className="font-bold text-neutral-900 dark:text-white">
              {topCompanies.length} Top Companies Indexed
            </span>
            <span className="text-neutral-300 dark:text-neutral-700">•</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
              {allJobs.length.toLocaleString()}+ Active Verified Roles
            </span>
            <span className="text-neutral-300 dark:text-neutral-700">•</span>
            <span className="text-neutral-500 dark:text-neutral-400">
              Zero Ghost Postings • Direct ATS Apply
            </span>
          </div>
        </header>

        {/* Companies Grid (Company identities & /companies/ links gated for unpaid visitors) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-16">
          {topCompanies.map((company, idx) => {
            const sampleJobId = companySampleJobIdMap.get(company.slug) || "";
            return (
              <div
                key={sampleJobId || `company-${idx}`}
                className="group p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-[#FF4742] dark:hover:border-[#FF4742] transition-all hover:shadow-md flex flex-col justify-between"
              >
                <CompanyNameGate
                  jobId={sampleJobId}
                  companyName={maskCompanyName(company.name)}
                  companyLogo={undefined}
                  companySlug=""
                  variant="card"
                  showLogo={true}
                  logoSize="sm"
                  linkToCompany={true}
                  jobsCount={company.count}
                />
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
