import type { Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AppAuthProvider } from "@/components/auth/auth-provider";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { SiteChrome } from "@/components/navigation/site-chrome";
import { generateWebsiteSchema } from "@/lib/seo";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://remoteworkdaily.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Remote Work Daily — Find Jobs Posted on Company Websites",
    template: "%s | Remote Work Daily",
  },
  description:
    "Find remote jobs posted directly on company websites. Remote Work Daily indexes verified openings straight from Greenhouse, Lever, Ashby, and company career pages with 100% transparent pay.",
  keywords: [
    "remote work daily",
    "find jobs posted on company websites",
    "direct company jobs",
    "direct ats jobs",
    "remote jobs",
    "work from home",
    "remote software engineer",
    "remote developer",
    "transparent salaries",
    "salary transparency",
    "digital nomad jobs",
    "verified remote work",
    "high paying remote jobs",
  ],
  authors: [{ name: "Remote Work Daily Editorial Team", url: SITE_URL }],
  creator: "Remote Work Daily",
  publisher: "Remote Work Daily",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
  },
  manifest: "/manifest.webmanifest",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    title: "Remote Work Daily — Verified Remote Jobs with Transparent Pay",
    description: "Looking for a verified remote job? Discover high-paying remote roles updated daily with 100% transparent compensation.",
    url: SITE_URL,
    siteName: "Remote Work Daily",
    locale: "en_US",
    type: "website",
    images: [
      {
        url: `${SITE_URL}/api/og`,
        width: 1200,
        height: 630,
        alt: "Remote Work Daily — Verified Remote Jobs with Transparent Pay",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Remote Work Daily — Verified Remote Jobs with Transparent Pay",
    description: "Browse verified remote jobs with transparent pay. Real salaries, no spam, updated daily.",
    creator: "@remoteworkdaily",
    images: [`${SITE_URL}/api/og`],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const websiteSchema = generateWebsiteSchema();

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Minilytics Web Analytics & Revenue Attribution */}
        <Script
          defer
          data-website-id="2u3p38016p60125j"
          src="https://minilytics.traggerozzyboune.workers.dev/js/script.js"
          strategy="afterInteractive"
        />
        {/* Google tag (gtag.js) */}
        <script
          async
          src="https://www.googletagmanager.com/gtag/js?id=G-9ZNPVPWNT8"
        />
        <script
          id="google-tag-init"
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'G-9ZNPVPWNT8');
            `,
          }}
        />
        <script
          id="rwd-auth-prepaint"
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                try {
                  var c = document.cookie || "";
                  var signedIn =
                    /(?:^|;\\s*)__client_uat(?:_[^=]+)?=[1-9]\\d*(?:;|$)/.test(c) ||
                    /(?:^|;\\s*)(?:rwd_onboarding_completed|onboarding_completed)=true(?:;|$)/.test(c) ||
                    Boolean(localStorage.getItem("remotework_user_email")) ||
                    localStorage.getItem("rwd_onboarding_completed") === "true" ||
                    localStorage.getItem("remotework_active_subscription") === "true";
                  if (signedIn) {
                    document.documentElement.dataset.signedIn = "true";
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 font-sans antialiased flex flex-col transition-colors selection:bg-[#FF4742]/20 selection:text-[#FF4742]`}
      >
        <AppAuthProvider>
          <ThemeProvider>
            <SiteChrome>{children}</SiteChrome>
          </ThemeProvider>
        </AppAuthProvider>
      </body>
    </html>
  );
}