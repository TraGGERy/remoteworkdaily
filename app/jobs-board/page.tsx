import { Suspense } from "react";
import type { Metadata } from "next";
import { getAllJobs } from "@/lib/jobs-repository";
import { sanitizeJobForPublic } from "@/lib/job-sanitizer";
import { JobBoardClient } from "@/components/job-board/job-board-client";

export const metadata: Metadata = {
  title: "Jobs Board — Personalized Remote Jobs",
  description:
    "Browse verified remote jobs matched to your saved preferences and customize your filters anytime.",
  robots: {
    index: false,
    follow: false,
  },
};

export const revalidate = 1800;

export default function JobsBoardPage() {
  const allJobs = getAllJobs();
  const publicJobs = allJobs.slice(0, 100).map((job) => sanitizeJobForPublic(job));

  return (
    <main className="min-h-screen bg-[#F3F4F8] dark:bg-neutral-950">
      <section
        id="jobs-board"
        className="bg-[#F3F4F8] dark:bg-neutral-950 py-4 sm:py-6 min-h-[calc(100vh-4rem)]"
      >
        <Suspense
          fallback={
            <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-neutral-400">
              <div className="w-8 h-8 border-2 border-[#FF4742] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <span>Loading your personalized jobs...</span>
            </div>
          }
        >
          <JobBoardClient
            initialJobs={publicJobs}
            initialTotalCount={allJobs.length}
            showPreferencesBar
          />
        </Suspense>
      </section>
    </main>
  );
}
