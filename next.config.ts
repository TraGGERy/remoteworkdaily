import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  compress: true,
  outputFileTracingExcludes: {
    "/**": [
      "./data/medical-aid-pool.json",
      "./data/mini-jobs-pool.json",
      "./input_videos/**",
      "./output_videos/**",
      "./tiktok_job_seeker_clips/**",
      "./debug_previews/**",
      "./scripts/**",
    ],
  },
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: "/:all*\\.(svg|jpg|png|webp|ico|woff|woff2)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/remote-:tag-jobs",
        destination: "/tag/:tag",
      },
      {
        source: "/remote-jobs-in-:location",
        destination: "/location/:location",
      },
      {
        source: "/api",
        destination: "/remote-jobs.json",
      },
      {
        source: "/10-best-virtual-secret-santa-ideas-for-remote-teams",
        destination: "/10-best-virtual-secret-santa-ideas-for",
      },
      {
        source: "/careerhound-review",
        destination: "/vs/careerhound",
      },
      {
        source: "/careerhound-reviews",
        destination: "/vs/careerhound",
      },
      {
        source: "/is-careerhound-legit",
        destination: "/vs/careerhound",
      },
      {
        source: "/careerhound-alternatives",
        destination: "/vs/careerhound",
      },
      {
        source: "/worldwide",
        destination: "/worldwide-remote-jobs",
      },
      {
        source: "/remote/jobs-for-introverts",
        destination: "/remote-jobs-for-introverts",
      },
      {
        source: "/remote/project-manager/titles",
        destination: "/project-manager-titles",
      },
    ];
  },
};

export default nextConfig;
