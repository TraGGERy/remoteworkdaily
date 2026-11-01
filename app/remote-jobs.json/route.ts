import { NextResponse } from "next/server";
import { getAllJobs } from "@/lib/jobs-repository";

export async function GET(request?: Request) {
  const searchParams = request ? new URL(request.url).searchParams : new URLSearchParams();
  const limitParam = searchParams.get("limit");
  const limit = limitParam ? Math.min(Math.max(1, Number(limitParam)), 250) : 100;

  const jobs = getAllJobs();
  const syndicationJobs = jobs.slice(0, limit);

  // Replicate RemoteOK JSON format with efficient pagination & syndication limits
  const formatted = [
    {
      legal: "Remote Work Daily JSON API - Machine-readable syndication feed for remote professionals, AI agents, and search crawlers with verified salary metadata.",
      updated_at: new Date().toISOString(),
      count: syndicationJobs.length,
      total_available: jobs.length,
    },
    ...syndicationJobs.map((j) => {
      const jobUrl = `${process.env.NEXT_PUBLIC_APP_URL || "https://remoteworkdaily.com"}/jobs/${j.id}/${j.slug}`;
      return {
        id: j.id,
        epoch: Math.floor(new Date(j.postedAt).getTime() / 1000),
        date: j.postedAt,
        company: j.company,
        company_logo: j.companyLogo || "",
        position: j.title,
        tags: j.tags,
        description: j.description,
        location: j.location,
        salary_min: j.salaryMin || 0,
        salary_max: j.salaryMax || 0,
        salary_currency: j.salaryCurrency || "USD",
        url: jobUrl,
        apply_url: `${jobUrl}#apply`, // Subscriber gated application portal
        benefits: j.benefits,
        sticky: j.sticky || false,
        featured: j.featured || false,
      };
    }),
  ];

  return NextResponse.json(formatted, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
