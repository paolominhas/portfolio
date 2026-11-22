import type { Metadata } from "next";
import EucoImpactContent from "@/components/euco-impact/EucoImpactContent";
import { DESCRIPTION, TITLE } from "@/data/euco-impact/copy";

/**
 * EUCO OUTREACH IMPACT: a bespoke page on the main site.
 *
 * Like option-pricing, the static folder wins over projects/[slug], and the card lives in
 * src/data/projects.ts (category 'music', no `external`), so the existing sitemap loop lists it.
 * Figures: src/data/euco-impact/facts.ts. Wording: copy.ts. Claims: claims.ts.
 * Charts fill in when tools/euco-impact writes src/data/euco-impact/sales.json.
 */

const URL = "https://paolo.org.uk/projects/euco-impact";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: { title: TITLE, description: DESCRIPTION, url: URL, type: "article" },
};

export default function EucoImpactPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: TITLE,
    description: DESCRIPTION,
    url: URL,
    author: { "@type": "Person", name: "Paolo Minhas", url: "https://paolo.org.uk" },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <EucoImpactContent />
    </>
  );
}
