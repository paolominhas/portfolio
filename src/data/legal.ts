import type { Metadata } from "next";

/**
 * LEGAL PAGES: the facts shared by /privacy, /terms and /partitura.
 *
 * Change LAST_UPDATED whenever the wording of any of the three pages changes.
 * It feeds the date shown on the pages and the <lastmod> in the sitemap.
 */

const SITE = "https://paolo.org.uk";

export const LAST_UPDATED = "2026-12-27";

/** Promises about time. The pages read them from here, so they cannot disagree. */
export const KEEP = {
  enquiries: "12 months",
  logs: "14 days",
  /** Stored calendar data, after Google access has been removed. */
  calendarAfterRemoval: "30 days",
} as const;

/** Full URLs, because the subdomain middleware rewrites relative paths. */
export const LEGAL_LINKS = [
  { name: "Privacy", href: `${SITE}/privacy` },
  { name: "Terms", href: `${SITE}/terms` },
];
export const FORM_PRIVACY_URL = `${SITE}/privacy#forms`;

export const LEGAL_PAGES = {
  privacy: {
    path: "/privacy",
    title: "Privacy",
    description: "What paolo.org.uk and its subdomains collect, why, who receives it, how long it is kept, and how to have it corrected or deleted.",
  },
  terms: {
    path: "/terms",
    title: "Terms",
    description: "Short, plain terms for using paolo.org.uk and its subdomains.",
  },
  partitura: {
    path: "/partitura",
    title: "Partitura",
    description: "Partitura is a private calendar planning app. What it is for, how it works, and why it asks for each Google Calendar permission.",
  },
} as const;

export type LegalPageKey = keyof typeof LEGAL_PAGES;

export function legalMetadata(key: LegalPageKey): Metadata {
  const { path, title, description } = LEGAL_PAGES[key];
  const url = `${SITE}${path}`;
  const full = `${title} | Paolo Minhas`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title: full, description, url, siteName: "Paolo Minhas", type: "website", images: ["/og-image.jpg"] },
    twitter: { card: "summary_large_image", title: full, description, images: ["/og-image.jpg"] },
  };
}

/** Where data goes, one entry per route. `steps` is the plain-text version of the diagram. */
export const ROUTES = [
  { id: "forms", short: "Your message", steps: ["Your message", "Formspree", "my inbox"] },
  { id: "email", short: "Your email", steps: ["Your email", "Cloudflare", "my inbox"] },
  { id: "main-visits", short: "Main site visit", steps: ["A visit to paolo.org.uk", "Cloudflare", "my server"] },
  { id: "subdomain-visits", short: "Subdomain visit", steps: ["A visit to a subdomain", "my server"] },
  { id: "partitura", short: "My calendar", steps: ["My Google Calendar", "Partitura on my server", "backups on my computer"] },
  { id: "detector-viewer", short: "3D viewer", steps: ["Opening the 3D detector viewer", "CERN"] },
] as const;

export type RouteId = (typeof ROUTES)[number]["id"];
