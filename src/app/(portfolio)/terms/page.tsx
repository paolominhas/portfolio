import LegalPage, { type LegalSection } from "@/components/legal/LegalPage";
import { legalMetadata } from "@/data/legal";

/** TERMS (paolo.org.uk/terms). The quietest of the three: type and spacing only. */

export const metadata = legalMetadata("terms");

const sections: LegalSection[] = [
  {
    id: "using",
    title: "Using the site",
    body: (
      <>
        <p>These terms cover paolo.org.uk and its subdomains, which are run by me, Paolo Minhas. You are welcome to read, link to and share anything here.</p>
        <p>Please do not try to break the sites, get into parts that are not public, or use them for anything unlawful.</p>
      </>
    ),
  },
  {
    id: "content",
    title: "Who owns what",
    body: (
      <>
        <p>Unless a page says otherwise, the writing, design, images and simulations are mine. You may quote short passages with credit and a link. For anything more, ask me first.</p>
        <p>Where code, fonts or data carry their own licence, that licence applies instead of this section.</p>
        <p>Other people's names, logos and work still belong to them.</p>
      </>
    ),
  },
  {
    id: "information",
    title: "Simulations and articles",
    body: (
      <>
        <p>These are here for interest and learning. I try to get them right, but some models are simplified and some articles will age. Check anything important before relying on it.</p>
        <p>Nothing here is professional advice. In particular, the option pricing pages are not financial advice.</p>
      </>
    ),
  },
  {
    id: "links",
    title: "Links to other sites",
    body: <p>I link to sites I do not control. A link is not a promise about what you will find there, and those sites have their own terms.</p>,
  },
  {
    id: "availability",
    title: "Availability",
    body: <p>I do not promise that the sites will always be online or free of faults. I may change or remove pages.</p>,
  },
  {
    id: "paid-work",
    title: "Paid work",
    body: <p>Website projects and tutoring have their own agreement. If that agreement and this page disagree, the agreement applies.</p>,
  },
  {
    id: "responsibility",
    title: "My responsibility to you",
    body: (
      <>
        <p>The public sites are free to use. As far as the law allows, I am not responsible for losses that come from relying on them or from their being unavailable.</p>
        <p>Nothing in these terms limits my responsibility for death or personal injury caused by negligence, for fraud, or for anything else the law does not let me limit. If you are a consumer, your legal rights are not affected.</p>
      </>
    ),
  },
  {
    id: "partitura",
    title: "Partitura",
    body: (
      <>
        <p>Partitura, at partitura.paolo.org.uk, is a private app with one user: me. There is no public sign-up, and nobody else may sign in or try to.</p>
        <p>It is provided as is, with no promise that it will be available or suit any purpose. The section above on my responsibility still applies.</p>
        <p>
          Read <a href="/partitura">what Partitura does</a> or <a href="/privacy#partitura">how it handles data</a>.
        </p>
      </>
    ),
  },
  {
    id: "law",
    title: "The law that applies",
    body: <p>The law of England and Wales applies to these terms. If you are a consumer living elsewhere, including Scotland or Northern Ireland, you keep any protection your local law gives you and can use your local courts.</p>,
  },
  {
    id: "contact",
    title: "Changes and questions",
    body: (
      <p>
        If I change these terms I will update the date at the top. Questions are welcome at <a href="mailto:info@paolo.org.uk">info@paolo.org.uk</a>. How I handle personal data is on the <a href="/privacy">privacy page</a>.
      </p>
    ),
  },
];

export default function TermsPage() {
  return <LegalPage title="Terms" intro={<p>The short version: enjoy the site, credit what you borrow, and check anything important before you rely on it.</p>} sections={sections} />;
}
