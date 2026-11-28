import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getAllJobs, triggerBackgroundSyncIfStale } from "@/lib/jobs-repository";
import { JobBoardClient } from "@/components/job-board/job-board-client";
import { generateJobPostingSchema } from "@/lib/seo";
import { AiSeoKnowledgeSection } from "@/components/seo/ai-seo-knowledge-section";

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://remoteworkdaily.com";

export const metadata: Metadata = {
  title: "Remote Work Daily — Verified Remote Jobs with Transparent Pay",
  description:
    "Find remote jobs posted directly on company websites. Remote Work Daily indexes verified openings straight from Greenhouse, Lever, Ashby, and company career pages with 100% transparent pay.",
  alternates: {
    canonical: SITE_URL,
  },
};

// Edge ISR caching: revalidate every 12 hours (jobs sync once daily via cron)
export const revalidate = 43200;

export default function Home() {
  // In serverless environments, cron (/api/jobs/sync) handles scheduled scraping.
  if (!process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
    triggerBackgroundSyncIfStale();
  }
  const allJobs = getAllJobs();
  const topSchemas = allJobs.slice(0, 10).map((job) => generateJobPostingSchema(job));

  return (
    <main className="min-h-screen">
      {/* Google Jobs Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(topSchemas) }}
      />

      {/* Focused Candidate-First Hero */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-3 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 mb-3">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>{allJobs.length.toLocaleString()} live company-direct roles · 3 free direct applies today</span>
        </div>

        <h1 className="text-2xl sm:text-4xl md:text-[42px] font-black text-neutral-900 dark:text-white tracking-tight leading-[1.12] max-w-3xl mx-auto">
          Apply straight on <span className="text-[#FF4742]">company websites</span>—skip the 500-applicant queue
        </h1>

        <p className="text-xs sm:text-sm md:text-base text-neutral-600 dark:text-neutral-400 mt-2.5 max-w-2xl mx-auto leading-relaxed">
          Verified remote roles pulled directly from Greenhouse, Lever, and Ashby career portals with upfront salary ranges and zero recruiter spam.
        </p>

        {/* Single Focused Candidate Value Pill */}
        <div className="flex flex-wrap items-center justify-center gap-3 mt-3.5">
          <Link
            href="/pro"
            data-ml-goal="pricing_cta"
            data-ml-goal-location="hero_top_pill"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-bold hover:bg-[#FF4742] dark:hover:bg-[#FF4742] dark:hover:text-white transition-all shadow-sm"
          >
            <span>⚡ Unlock 6-Hour Early Access &amp; HR Emails — $2.99 7-Day Pass (No Auto-Renew)</span>
            <span className="font-extrabold">→</span>
          </Link>
          <Link
            href="/hire-remotely"
            className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors"
          >
            <span>Hiring? Post a role</span>
            <span>→</span>
          </Link>
        </div>
      </div>

      {/* Master Client Job Board - Initial slice of 100 jobs minimizes HTML RSC payload from 97MB to ~130KB */}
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

      {/* AI-SEO Structured Knowledge & Market Authority Section */}
      <AiSeoKnowledgeSection />
    </main>
  );
}
