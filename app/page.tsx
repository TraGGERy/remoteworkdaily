import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, DollarSign, Star, XCircle } from "lucide-react";
import { getAllJobs, triggerBackgroundSyncIfStale } from "@/lib/jobs-repository";
import { JobBoardClient } from "@/components/job-board/job-board-client";
import { generateJobPostingSchema } from "@/lib/seo";
import { AiSeoKnowledgeSection } from "@/components/seo/ai-seo-knowledge-section";
import { formatSalary } from "@/lib/utils";

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://remoteworkdaily.com";

export const metadata: Metadata = {
  title: "Remote Work Daily — Verified Remote Jobs with Transparent Pay",
  description:
    "Find remote jobs posted directly on company websites. Remote Work Daily indexes verified openings straight from Greenhouse, Lever, Ashby, and company career pages with 100% transparent pay.",
  alternates: {
    canonical: SITE_URL,
  },
};

// Edge ISR caching: revalidate every 24 hours (jobs sync once daily via GitHub Actions)
export const revalidate = 86400;

export default function Home() {
  // In serverless environments, cron (/api/jobs/sync) handles scheduled scraping.
  if (!process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
    triggerBackgroundSyncIfStale();
  }
  const allJobs = getAllJobs();
  const topSchemas = allJobs.slice(0, 10).map((job) => generateJobPostingSchema(job));
  const previewCards = allJobs.slice(0, 3);

  return (
    <main className="min-h-screen bg-white dark:bg-neutral-950">
      {/* Google Jobs Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(topSchemas) }}
      />

      {/* CareerHound-Style Full-Bleed Brand Hero (#FF4742) */}
      <section className="relative overflow-hidden bg-[#FF4742] text-white pt-10 sm:pt-14 pb-0">
        {/* Subtle Dot-Matrix Accents */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-12 mx-auto max-w-5xl h-48 opacity-20"
          style={{
            backgroundImage: "radial-gradient(#ffffff 1.5px, transparent 1.5px)",
            backgroundSize: "16px 16px",
          }}
        />

        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <h1 className="text-3xl sm:text-5xl md:text-[54px] font-black tracking-tight leading-[1.08] text-white">
            Find remote jobs not on LinkedIn/Indeed
          </h1>

          <p className="text-sm sm:text-lg text-white/90 font-medium mt-4 max-w-2xl mx-auto leading-relaxed">
            We find verified remote jobs posted directly on company websites — with upfront pay and zero recruiter spam.
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="flex flex-wrap items-center justify-center gap-3 mt-7">
            <a
              href="#jobs-board"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-white text-neutral-950 text-sm sm:text-base font-extrabold shadow-lg shadow-black/15 hover:bg-neutral-100 active:scale-[0.98] transition-all"
            >
              <span>View Jobs</span>
              <ArrowRight className="w-4 h-4" />
            </a>

            <Link
              href="/pro"
              data-ml-goal="pricing_cta"
              data-ml-goal-location="hero_top_pill"
              className="inline-flex items-center gap-1.5 px-5 py-3.5 rounded-xl border border-white/40 bg-white/10 hover:bg-white/20 text-white text-sm font-bold backdrop-blur-sm transition-all"
            >
              <span>Unlock Direct Apply — From $3.99/week</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Social Proof Cluster */}
          <div className="mt-7 flex flex-col items-center justify-center gap-2">
            <div className="flex items-center -space-x-2">
              {[
                { initials: "AM", bg: "bg-neutral-900" },
                { initials: "DK", bg: "bg-amber-500" },
                { initials: "SR", bg: "bg-emerald-600" },
                { initials: "JL", bg: "bg-sky-600" },
              ].map((avatar) => (
                <div
                  key={avatar.initials}
                  className={`w-9 h-9 rounded-full ${avatar.bg} text-white text-xs font-black flex items-center justify-center ring-2 ring-white shadow-sm`}
                >
                  {avatar.initials}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-0.5 text-amber-300">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="w-4 h-4 fill-amber-300 text-amber-300" />
              ))}
            </div>
            <p className="text-xs sm:text-sm text-white/95 font-medium">
              <strong className="font-extrabold">{allJobs.length.toLocaleString()}+</strong> verified company-direct roles ·{" "}
              <strong className="font-extrabold">3 free direct applies</strong> daily
            </p>
          </div>

          {/* Overlapping Product Preview Mockup Card */}
          <div className="mt-9 mx-auto max-w-4xl rounded-t-2xl bg-[#F3F4F8] dark:bg-neutral-900 p-4 sm:p-6 shadow-2xl border-x border-t border-white/25 text-left">
            <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-4 items-start">
              {/* Mini Filters Sidebar Preview */}
              <div className="hidden md:block rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 p-4 space-y-3">
                <div className="text-xs font-extrabold text-neutral-900 dark:text-white">Filters</div>
                {["Category", "Country", "Remote", "Salary"].map((label) => (
                  <div key={label} className="space-y-1">
                    <div className="text-[11px] font-bold text-neutral-700 dark:text-neutral-300">{label}</div>
                    <div className="h-7 rounded-md border border-neutral-200 dark:border-neutral-800 px-2.5 flex items-center text-[11px] text-neutral-400">
                      Select...
                    </div>
                  </div>
                ))}
              </div>

              {/* Stacked Live Job Cards Preview */}
              <div className="space-y-2.5">
                {previewCards.map((job, idx) => {
                  const salary = formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency);
                  return (
                    <a
                      key={job.id}
                      href="#jobs-board"
                      className={`block rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 p-4 shadow-sm hover:border-[#FF4742] transition-colors ${
                        idx === 0 ? "md:ml-6" : idx === 1 ? "md:ml-3" : ""
                      }`}
                    >
                      <div className="font-extrabold text-sm sm:text-base text-neutral-900 dark:text-white truncate">
                        {job.title}
                      </div>
                      <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                        {job.company}
                      </div>
                      {idx === 2 && (
                        <div className="mt-2.5 space-y-1.5">
                          {salary && (
                            <div className="flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400">
                              <DollarSign className="w-3.5 h-3.5" />
                              <span>{salary}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-1 text-[11px] text-neutral-500">
                            <Clock className="w-3 h-3" />
                            <span>Posted directly on company site</span>
                          </div>
                          <div className="pt-1 flex items-center gap-2">
                            <span className="px-3 py-1 rounded-full bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-[11px] font-bold">
                              Apply Now
                            </span>
                            <span className="px-3 py-1 rounded-full border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 text-[11px] font-bold">
                              More
                            </span>
                          </div>
                        </div>
                      )}
                    </a>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CareerHound-Style Comparison Section */}
      <section className="bg-white dark:bg-neutral-950 py-14 sm:py-16 px-4 sm:px-6 border-b border-neutral-200 dark:border-neutral-800">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl sm:text-4xl font-black text-center text-neutral-900 dark:text-white tracking-tight">
            Tired of getting auto-rejections?
          </h2>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-12">
            {/* LinkedIn / Indeed */}
            <div className="space-y-4">
              <h3 className="text-lg font-extrabold text-neutral-900 dark:text-white">
                LinkedIn / Indeed
              </h3>
              <ul className="space-y-3 text-sm sm:text-base text-neutral-600 dark:text-neutral-400">
                {[
                  '"Posted 1 hour ago, over 200 applicants."',
                  "Low reply rate for interviews.",
                  "Advertised jobs = recruiter spam.",
                  "Ghost jobs that stopped hiring weeks ago.",
                  "Hidden salaries until round 3.",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <XCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Remote Work Daily */}
            <div className="space-y-4">
              <h3 className="text-lg font-extrabold text-neutral-900 dark:text-white">
                Remote Work Daily
              </h3>
              <ul className="space-y-3 text-sm sm:text-base text-neutral-700 dark:text-neutral-300">
                {[
                  "Less competition — apply directly on company ATS.",
                  "High reply rate for interviews.",
                  "Jobs pulled straight from company career pages.",
                  "Real, verified remote roles refreshed daily.",
                  "Same direct-apply edge — from $3.99/week.",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Master Client Job Board on Clean Light-Gray Canvas */}
      <section id="jobs-board" className="bg-[#F3F4F8] dark:bg-neutral-950 py-4 sm:py-6">
        <Suspense
          fallback={
            <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-neutral-400">
              <div className="w-8 h-8 border-2 border-[#FF4742] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <span>Loading jobs...</span>
            </div>
          }
        >
          <JobBoardClient initialJobs={allJobs.slice(0, 100)} initialTotalCount={allJobs.length} />
        </Suspense>
      </section>

      {/* AI-SEO Structured Knowledge & Market Authority Section */}
      <AiSeoKnowledgeSection />
    </main>
  );
}
