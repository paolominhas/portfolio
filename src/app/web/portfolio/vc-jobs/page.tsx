import type { Metadata } from "next";
import VcJobsContent from "@/components/web/vcjobs/VcJobsContent";

export const metadata: Metadata = {
  title: "Where VC-backed companies post their jobs",
  description:
    "A Python scraper that starts from venture-capital job boards, finds the hiring system each portfolio company really uses, and lists open roles in the UK, US and EU. Try the detector, the location rules and the robots.txt checker.",
  alternates: { canonical: "https://web.paolo.org.uk/portfolio/vc-jobs" },
  openGraph: {
    title: "Where VC-backed companies post their jobs",
    description: "A polite, company-first scraper for venture-capital portfolio jobs in the UK, US and EU, with the parts you can try in the browser.",
    url: "https://web.paolo.org.uk/portfolio/vc-jobs",
    type: "article",
  },
};

export default function VcJobsPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareSourceCode",
    name: "vcjobs",
    description: "Finds where venture-capital portfolio companies list their jobs, in the UK, US and EU.",
    programmingLanguage: "Python",
    url: "https://web.paolo.org.uk/portfolio/vc-jobs",
    author: { "@type": "Person", name: "Paolo Minhas", url: "https://paolo.org.uk" },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <VcJobsContent />
    </>
  );
}
