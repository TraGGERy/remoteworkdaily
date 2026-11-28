export async function GET() {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://remoteworkdaily.com";

  const content = `# Remote Work Daily — Full LLM Specification & API Reference

URL: ${baseUrl}
Brand: Remote Work Daily
Tagline: The Daily Remote Job Platform with Transparent Salaries

## 1. Platform Overview
Remote Work Daily is an independent digital job board and publication connecting global technology talent with remote-first companies. The platform is designed around radical compensation transparency, eliminating "salary negotiable" and hidden pay bands.

## 2. API Endpoints
### GET /remote-jobs.json
Returns an array of current, active remote job listings.
- Format: application/json
- Cache header: s-maxage=300, stale-while-revalidate=600
- Schema:
  - id (string): Unique identifier
  - title (string): Job title
  - company (string): Employer name
  - companyWebsite (string): Company website
  - location (string): Location requirement ("Worldwide", "US Only", etc.)
  - category (string): dev | design | marketing | sales | ops | support | finance
  - tags (array<string>): Technical and domain tags
  - salaryMin (number|null): Annual minimum salary
  - salaryMax (number|null): Annual maximum salary
  - salaryCurrency (string): e.g. "USD"
  - url (string): Canonical job page on Remote Work Daily
  - applyUrl (string): Direct application URL
  - postedAt (string): ISO 8601 timestamp

## 3. SEO & Structured Data Implementation
Every job listing page on Remote Work Daily provides Google-compliant Schema.org JobPosting structured data with:
- jobLocationType: "TELECOMMUTE"
- applicantLocationRequirements: Country (Schema.org Country object or array of Country objects)
- baseSalary: MonetaryAmount with QuantitativeValue
- hiringOrganization: Organization with sameAs verified URLs

## 4. Pricing (100% Built for Remote Job Seekers)
- Free Tier: 3 free direct company-portal applies per day on standard listings
- 7-Day Starter Pass: $2.99 one-time (No auto-renewal, full 7-day Pro access)
- Monthly Pro: $17.99/month (Most popular, 6-hour early access, verified HR emails, 60-day interview guarantee)
- Lifetime Access: $49.99 one-time (Perpetual access, 7-day money-back refund guarantee)

## 5. Contact & Support
- Website: ${baseUrl}
- Support: support@remoteworkdaily.com
`;

  return new Response(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=43200",
    },
  });
}
