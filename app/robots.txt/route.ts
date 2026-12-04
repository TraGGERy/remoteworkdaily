export async function GET() {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://remoteworkdaily.com";

  const disallowedPaths = [
    "Disallow: /api/jobs",
    "Disallow: /api/og/",
    "Disallow: /api/cron/",
    "Disallow: /api/user/",
    "Disallow: /api/checkout",
    "Disallow: /api/plaid",
    "Disallow: /api/stripe",
    "Disallow: /dashboard/",
  ].join("\n");

  const robots = `# Remote Work Daily Robots.txt (SEO & AI-SEO / GEO Enabled)
User-agent: *
Allow: /
${disallowedPaths}

# AI Search & Answer Engine Bots (Public HTML Access Only — APIs & OG Disallowed)
User-agent: GPTBot
Allow: /
${disallowedPaths}

User-agent: ChatGPT-User
Allow: /
${disallowedPaths}

User-agent: PerplexityBot
Allow: /
${disallowedPaths}

User-agent: ClaudeBot
Allow: /
${disallowedPaths}

User-agent: anthropic-ai
Allow: /
${disallowedPaths}

User-agent: Google-Extended
Allow: /
${disallowedPaths}

User-agent: Bingbot
Allow: /
${disallowedPaths}

# Sitemap & LLMs Manifest
Sitemap: ${baseUrl}/sitemap.xml
# LLMs context: ${baseUrl}/llms.txt
`;

  return new Response(robots, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
