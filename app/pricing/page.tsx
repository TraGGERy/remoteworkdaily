import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ProPricingCards } from "@/components/pricing/pro-pricing-cards";
import {
  HelpCircle,
  ShieldCheck,
  Zap,
  Sparkles,
  Lock,
  Scale,
  Clock,
} from "lucide-react";

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://remoteworkdaily.com";

export const metadata: Metadata = {
  title: "Pricing & Plans — Candidate Early Access & Direct ATS Pass | Remote Work Daily",
  description:
    "Simple, transparent pricing for remote job seekers. Try 3 free direct applies daily or unlock 6-hour early access and verified HR emails with our $2.99 7-day one-time pass.",
  alternates: {
    canonical: `${SITE_URL}/pricing`,
  },
  openGraph: {
    title: "Pricing & Plans — Candidate Early Access Pass | Remote Work Daily",
    description:
      "Simple, transparent pricing for remote job seekers. Unlock 6-hour early access, unlimited direct ATS links, and verified HR emails starting at $2.99 one-time.",
    url: `${SITE_URL}/pricing`,
    siteName: "Remote Work Daily",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Pricing & Plans — Remote Work Daily",
    description:
      "Unlock 6-hour early access, direct company ATS links, and verified HR emails from $2.99 one-time (no auto-renew).",
  },
};

const FAQ_ITEMS = [
  {
    question: "How does the $2.99 7-Day Starter Pass work?",
    answer:
      "It is a single one-time payment of $2.99 for 7 full days of Pro access—including 6-hour early access, unlimited direct ATS links, verified HR emails, and AI resume tailoring. It never auto-renews.",
  },
  {
    question: "Can I try Remote Work Daily for free first?",
    answer:
      "Yes! Every visitor gets 3 free direct company-portal applies per day on standard listings—no credit card or sign-up required—so you can verify our direct Greenhouse, Lever, and Ashby links yourself.",
  },
  {
    question: "How does 6-Hour Early Access help me get more interviews?",
    answer:
      "When a new remote role goes live on a company's career portal, Pro members see it immediately—6 hours before it hits public job boards and gets flooded with 500+ LinkedIn applicants.",
  },
  {
    question: "What is your 7-Day Money-Back Guarantee?",
    answer:
      "If you are not 100% satisfied for any reason within 7 days of purchasing any pass or plan, email support@remoteworkdaily.com and we will issue an immediate, no-questions-asked full refund.",
  },
  {
    question: "How does the 60-Day 2-Interview Guarantee work?",
    answer:
      "If you subscribe to Monthly Pro or Lifetime Access, actively apply to at least 15 verified roles using our direct ATS links, and do not receive at least 2 recruiter screening invitations within 60 days, we will refund 100% of your purchase.",
  },
  {
    question: "What payment methods are accepted?",
    answer:
      "We accept Apple Pay, Google Pay, Stripe Link, and all major debit and credit cards via Stripe 256-bit SSL encrypted checkout. Subscriptions can be canceled in 1 click anytime.",
  },
];

export default function PricingPage() {
  const jsonLdData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/pricing#webpage`,
        url: `${SITE_URL}/pricing`,
        name: "Pricing & Plans — Remote Work Daily",
        description:
          "Transparent pricing for remote job seekers. Unlock 6-hour early access and direct company ATS links starting at $2.99 one-time.",
        breadcrumb: {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: "Pricing", item: `${SITE_URL}/pricing` },
          ],
        },
      },
      {
        "@type": "Product",
        "@id": `${SITE_URL}/pricing#product`,
        name: "Remote Work Daily Candidate Pro Pass",
        description:
          "6-hour early access to company-direct remote job listings, verified HR contact emails, and AI resume tailoring for remote job seekers.",
        brand: { "@type": "Brand", name: "Remote Work Daily" },
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: "USD",
          lowPrice: "2.99",
          highPrice: "49.99",
          offerCount: 3,
          offers: [
            {
              "@type": "Offer",
              name: "7-Day Starter Pass",
              price: "2.99",
              priceCurrency: "USD",
              availability: "https://schema.org/InStock",
              url: `${SITE_URL}/pricing#candidate-pricing`,
              priceValidUntil: "2027-12-31",
              description: "One-time $2.99 payment for 7 days of full Pro access. Zero auto-renewal.",
            },
            {
              "@type": "Offer",
              name: "Monthly Pro",
              price: "17.99",
              priceCurrency: "USD",
              availability: "https://schema.org/InStock",
              url: `${SITE_URL}/pricing#candidate-pricing`,
              priceValidUntil: "2027-12-31",
              description: "Unlimited 6-hour early access, direct ATS links, verified HR emails, and AI resume tailoring.",
            },
            {
              "@type": "Offer",
              name: "Lifetime Access",
              price: "49.99",
              priceCurrency: "USD",
              availability: "https://schema.org/InStock",
              url: `${SITE_URL}/pricing#candidate-pricing`,
              priceValidUntil: "2027-12-31",
              description: "One-time payment for perpetual lifetime access to all early alerts, HR contacts, and AI tools.",
            },
          ],
        },
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE_URL}/pricing#faq`,
        mainEntity: FAQ_ITEMS.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: { "@type": "Answer", text: item.answer },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdData) }}
      />

      <main className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 pt-10 pb-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header & Value Proposition */}
          <div className="text-center max-w-3xl mx-auto mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              <span>100% Built for Remote Job Seekers • 3 Free Direct Applies Daily</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-black text-neutral-900 dark:text-white tracking-tight leading-tight">
              Simple, Risk-Free Pricing to Land Your Next Remote Role
            </h1>

            <p className="mt-4 text-base sm:text-lg text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-2xl mx-auto">
              Start with our <strong>$2.99 7-day one-time pass</strong> (zero auto-renewal) or go Monthly / Lifetime. Every plan is backed by our 7-day 100% money-back guarantee.
            </p>
          </div>

          {/* Candidate Pricing Cards */}
          <section id="candidate-pricing" className="mb-20">
            <ProPricingCards />
          </section>

          {/* Comparison Table */}
          <section className="mt-20 max-w-5xl mx-auto">
            <div className="text-center mb-10">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold mb-2">
                <Scale className="w-3.5 h-3.5" />
                <span>Job Seeker Comparison</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white">
                Why Job Seekers Choose Remote Work Daily
              </h2>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
              <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[600px]">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/60">
                    <th className="py-4 px-5 font-bold text-neutral-900 dark:text-white w-1/4">Feature</th>
                    <th className="py-4 px-4 font-black text-[#FF4742] bg-rose-50/50 dark:bg-rose-950/20 border-x border-rose-200 dark:border-rose-900/60">
                      Remote Work Daily
                    </th>
                    <th className="py-4 px-4 font-bold text-neutral-600 dark:text-neutral-400">LinkedIn Premium</th>
                    <th className="py-4 px-4 font-bold text-neutral-600 dark:text-neutral-400">Legacy Job Boards</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                  <tr>
                    <td className="py-4 px-5 font-bold text-neutral-800 dark:text-neutral-200">Entry Price</td>
                    <td className="py-4 px-4 font-black text-neutral-900 dark:text-white bg-rose-50/30 dark:bg-rose-950/10 border-x border-rose-200 dark:border-rose-900/60">
                      $2.99 one-time (7 days) · $17.99/mo · $49.99 lifetime
                    </td>
                    <td className="py-4 px-4 text-neutral-600 dark:text-neutral-400">$39.99 / mo recurring</td>
                    <td className="py-4 px-4 text-neutral-600 dark:text-neutral-400">Free (flooded with ghost jobs)</td>
                  </tr>
                  <tr>
                    <td className="py-4 px-5 font-bold text-neutral-800 dark:text-neutral-200">Application Path</td>
                    <td className="py-4 px-4 font-bold text-emerald-600 dark:text-emerald-400 bg-rose-50/30 dark:bg-rose-950/10 border-x border-rose-200 dark:border-rose-900/60">
                      100% Direct to Company ATS (Greenhouse, Lever, Ashby)
                    </td>
                    <td className="py-4 px-4 text-neutral-600 dark:text-neutral-400">Easy Apply pile (500+ applicants)</td>
                    <td className="py-4 px-4 text-neutral-600 dark:text-neutral-400">Recruiter redirects &amp; ad loops</td>
                  </tr>
                  <tr>
                    <td className="py-4 px-5 font-bold text-neutral-800 dark:text-neutral-200">Early Access Window</td>
                    <td className="py-4 px-4 font-black text-[#FF4742] bg-rose-50/30 dark:bg-rose-950/10 border-x border-rose-200 dark:border-rose-900/60">
                      6-Hour Early Access (&lt;15 applicants)
                    </td>
                    <td className="py-4 px-4 text-neutral-600 dark:text-neutral-400">None</td>
                    <td className="py-4 px-4 text-neutral-600 dark:text-neutral-400">Delayed aggregator scraping</td>
                  </tr>
                  <tr>
                    <td className="py-4 px-5 font-bold text-neutral-800 dark:text-neutral-200">Guarantee</td>
                    <td className="py-4 px-4 font-bold text-emerald-600 dark:text-emerald-400 bg-rose-50/30 dark:bg-rose-950/10 border-x border-rose-200 dark:border-rose-900/60">
                      7-Day 100% Refund + 60-Day Interview Guarantee
                    </td>
                    <td className="py-4 px-4 text-neutral-400">None</td>
                    <td className="py-4 px-4 text-neutral-400">None</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* FAQ Section */}
          <section className="mt-20 max-w-4xl mx-auto">
            <div className="text-center mb-10">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-bold mb-2">
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Frequently Asked Questions</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white">
                Billing &amp; Access Questions
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {FAQ_ITEMS.map((item, index) => (
                <div
                  key={index}
                  className="p-6 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm"
                >
                  <h3 className="text-sm font-black text-neutral-900 dark:text-white mb-2 leading-snug">
                    {item.question}
                  </h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {item.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Bottom Candidate CTA */}
          <div className="mt-20 p-8 sm:p-10 rounded-3xl bg-neutral-900 text-white text-center border border-neutral-800 shadow-xl relative overflow-hidden">
            <div className="relative z-10 max-w-2xl mx-auto">
              <h3 className="text-2xl sm:text-3xl font-black mb-3">
                Ready to Beat the 500-Applicant Crowd?
              </h3>
              <p className="text-xs sm:text-sm text-neutral-300 mb-8 leading-relaxed">
                Unlock 6-hour early access, direct company career portals, and verified HR contact emails for just $2.99 one-time—no auto-renewal.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <a
                  href="#candidate-pricing"
                  className="w-full sm:w-auto py-3.5 px-6 rounded-xl font-bold text-xs sm:text-sm bg-[#FF4742] hover:bg-[#e03a35] text-white flex items-center justify-center gap-2 transition-all active:scale-95 shadow-lg shadow-rose-500/20"
                >
                  <Zap className="w-4 h-4 fill-current" />
                  <span>Get 7-Day Starter Pass ($2.99)</span>
                </a>
                <Link
                  href="/"
                  className="w-full sm:w-auto py-3.5 px-6 rounded-xl font-bold text-xs sm:text-sm bg-neutral-800 hover:bg-neutral-700 text-white flex items-center justify-center gap-2 transition-all border border-neutral-700"
                >
                  <span>Try 3 Free Direct Applies First →</span>
                </Link>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-[11px] text-neutral-400">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  7-Day Refund Guarantee
                </span>
                <span>•</span>
                <span className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-blue-400" />
                  Stripe SSL Encrypted
                </span>
                <span>•</span>
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  Zero Auto-Renewal on Starter Pass
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
