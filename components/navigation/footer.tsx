import React from "react";
import Link from "next/link";
import { NewsletterSignup } from "@/components/marketing/newsletter-signup";
import { LoggedOutOnly } from "@/components/auth/logged-out-only";

export function Footer() {
  return (
    <footer className="w-full border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 py-12 px-4 sm:px-6 transition-colors mt-20">
      <div className="max-w-7xl mx-auto">
        {/* Daily Job Alerts & Marketing Capture — hidden for signed-in users */}
        <LoggedOutOnly>
          <div className="mb-12">
            <NewsletterSignup />
          </div>
        </LoggedOutOnly>

        <div className="flex flex-col md:flex-row items-center justify-between gap-6 text-xs text-neutral-500 dark:text-neutral-400">
          <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
            <span className="font-bold text-neutral-800 dark:text-neutral-200">
              © {new Date().getFullYear()} Remote Work Daily
            </span>
            <span className="hidden sm:inline text-neutral-300 dark:text-neutral-700">|</span>
            <span>Direct company-website jobs · Payments secured by Stripe</span>
            <span className="hidden sm:inline text-neutral-300 dark:text-neutral-700">|</span>
            <a href="mailto:support@remoteworkdaily.com" className="hover:text-[#FF4742] transition-colors font-medium">
              support@remoteworkdaily.com
            </a>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 font-medium">
            <Link href="/remote-dev-jobs" className="hover:text-[#FF4742] transition-colors">
              Engineering
            </Link>
            <Link href="/remote-design-jobs" className="hover:text-[#FF4742] transition-colors">
              Design
            </Link>
            <Link href="/remote-marketing-jobs" className="hover:text-[#FF4742] transition-colors">
              Marketing
            </Link>
            <Link href="/worldwide-remote-jobs" className="hover:text-[#FF4742] transition-colors font-semibold">
              Worldwide Jobs
            </Link>
            <Link href="/companies" className="hover:text-[#FF4742] transition-colors font-semibold">
              Companies
            </Link>
            <Link href="/remote-jobs-for-introverts" className="hover:text-[#FF4742] transition-colors">
              Jobs for Introverts
            </Link>
            <Link href="/project-manager-titles" className="hover:text-[#FF4742] transition-colors">
              PM Titles
            </Link>
            <Link href="/vs/careerhound" className="hover:text-[#FF4742] transition-colors">
              CareerHound vs RWD
            </Link>
            <Link href="/pro" className="hover:text-[#FF4742] transition-colors font-bold text-amber-600 dark:text-amber-400">
              ⚡ Pro Early Access
            </Link>
            <Link href="/features" className="hover:text-[#FF4742] transition-colors font-medium">
              Features
            </Link>
            <Link href="/pricing" className="hover:text-[#FF4742] transition-colors font-medium">
              Pricing
            </Link>
            <Link href="/about" className="hover:text-[#FF4742] transition-colors font-medium">
              About Us
            </Link>
            <Link href="/tools/remote-savings-calculator" className="hover:text-[#FF4742] transition-colors">
              WFH Savings Calculator
            </Link>
            <Link href="/tools/cv-tailor" className="hover:text-[#FF4742] transition-colors font-semibold">
              AI Resume Tailor
            </Link>
            <Link href="/ghost-job-listings-on-the-rise-how-to" className="hover:text-[#FF4742] transition-colors">
              Ghost Jobs Guide
            </Link>
            <Link href="/contact" className="hover:text-[#FF4742] transition-colors">
              Contact
            </Link>
            <Link
              href="https://safetywing.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#FF4742] transition-colors"
            >
              Nomad Health Insurance
            </Link>
            <Link href="/remote-jobs.json" target="_blank" className="hover:text-[#FF4742] transition-colors">
              API Feed
            </Link>
            <Link href="/privacy-policy" className="hover:text-[#FF4742] transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms-and-conditions" className="hover:text-[#FF4742] transition-colors">
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
