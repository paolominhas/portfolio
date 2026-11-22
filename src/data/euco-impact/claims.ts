/**
 * CLAIMS LEDGER: every statement the page makes about impact, with how well it is backed.
 *
 *   documented   there is a document, a listing or a record I can show
 *   needs-figure there is a number to find, and the tool or a report will give it
 *   needs-partner only someone outside EUCO can confirm it
 *
 * Nothing here is allowed to read as proven when it is not. When a claim is firmed up,
 * change `status` and fill `evidence`. Written by me, edit freely.
 */

export type ClaimStatus = "documented" | "needs-figure" | "needs-partner";

export const STATUS_LABEL: Record<ClaimStatus, string> = {
  documented: "Documented",
  "needs-figure": "Needs a figure",
  "needs-partner": "Needs a partner to confirm",
};

export interface Claim {
  id: string;
  status: ClaimStatus;
  claim: string;
  evidence: string;
  next?: string;
}

export const CLAIMS: Claim[] = [
  {
    id: "joint-concert",
    status: "documented",
    claim: "EUCO and the Roma Tre Orchestra played a joint concert at the Reid Concert Hall on 7 March 2026, in partnership with the Italian Institute of Culture in Edinburgh.",
    evidence: "EUCO's concert listing and the printed programme welcome.",
  },
  {
    id: "first-collaboration",
    status: "documented",
    claim: "The Institute's director described it in the programme as the first collaboration between the two university orchestras.",
    evidence: "Programme welcome, signed by the director of the Italian Cultural Institute in Edinburgh.",
    next: "Keep a scan of the programme page to show an employer.",
  },
  {
    id: "season-takings",
    status: "documented",
    claim: "285 payments totalling £2,979.00 went through Stripe between 8 October 2025 and 31 March 2026; £2,741.91 was left after fees, programme printing and the sponsor's £200.",
    evidence: "Stripe activity export and treasurer records; the arithmetic is on this page.",
    next: "Confirm which ticket channels fed that Stripe account (see the note under the money chart).",
  },
  {
    id: "local-sponsor",
    status: "documented",
    claim: "Stringers of Edinburgh sponsored £200 towards programme printing in 2025–26.",
    evidence: "Treasurer records: bank transfer, off Stripe.",
  },
  {
    id: "platform",
    status: "documented",
    claim: "I built the ticketing platform with QR check-in, so sales are recorded per concert from then on.",
    evidence: "The code and the live site at tickets.eu-co.co.uk.",
    next: "Say which season it first sold for. The export above may pre-date it.",
  },
  {
    id: "export-coverage",
    status: "needs-figure",
    claim: "The Stripe export covers every ticket sold in the window.",
    evidence: "Not known. Some sales may have gone through other channels such as Ticket Tailor.",
    next: "Check the channels against the box-office record before quoting any total as 'all sales'.",
  },
  {
    id: "tickets-not-payments",
    status: "needs-figure",
    claim: "How many tickets those 285 payments were. My CV says 400+.",
    evidence: "A payment can hold several tickets, so 285 is a count of payments, not of tickets.",
    next: "Count tickets from the platform's orders table and make the CV and this page agree.",
  },
  {
    id: "joint-concert-sales",
    status: "needs-figure",
    claim: "How the joint concert sold compared with the others: revenue, lead time, ticket mix.",
    evidence: "No per-concert breakdown has been published.",
    next: "Run tools/euco-impact on the Stripe export. The sales charts above fill themselves in.",
  },
  {
    id: "year-on-year",
    status: "needs-figure",
    claim: "That 2025–26 was a higher-attendance season than earlier ones.",
    evidence: "Only this one season has figures here.",
    next: "Prior-year Stripe or Ticket Tailor exports, or door counts. Without them, do not say 'highest'.",
  },
  {
    id: "sponsorship-raised",
    status: "needs-figure",
    claim: "How much the Italian Institute contributed to the joint concert.",
    evidence: "Not on file here.",
    next: "Treasurer figure; then add it to facts.ts and to the waterfall.",
  },
  {
    id: "donations",
    status: "needs-figure",
    claim: "Optional donations at checkout raised more under the new platform than under Ticket Tailor.",
    evidence: "Ticket Tailor's donations were sizeable; no like-for-like comparison has been made.",
    next: "Donation attach rate per concert from both systems, for the same concerts.",
  },
  {
    id: "reach",
    status: "needs-figure",
    claim: "Listing the concerts on Bachtrack and What's On in Edinburgh widened the audience.",
    evidence: "The listings exist; no referral numbers have been pulled.",
    next: "Website analytics by source for the booking page.",
  },
  {
    id: "ongoing-partnership",
    status: "needs-partner",
    claim: "The partnership with the Institute is ongoing, including attendance at the Festa della Repubblica.",
    evidence: "From my CV. No document on this page.",
    next: "A dated line from the Institute, or a copy of the invitation.",
  },
  {
    id: "second-institute",
    status: "needs-partner",
    claim: "A second national cultural institute (the French Institute) showed interest in working with EUCO.",
    evidence: "From a draft letter of mine, not from anything received.",
    next: "Do not use until there is a reply to point to.",
  },
  {
    id: "exchange",
    status: "needs-partner",
    claim: "The joint concert led to further exchange with Roma Tre or other ensembles.",
    evidence: "The director hoped for a long-lasting exchange. That was a hope, and nothing here shows it happened.",
    next: "Ask Roma Tre and the Institute whether a second visit or exchange is planned.",
  },
];

/** Things this page deliberately does not say, and why. */
export const CANNOT_CLAIM: { statement: string; why: string }[] = [
  {
    statement: "That the Italian partnership caused any change in sales.",
    why: "The window holds one joint concert and no earlier season to compare it with. Programmes, weather, exam weeks and word of mouth all moved at once.",
  },
  {
    statement: "That I changed the music scene in Edinburgh.",
    why: "Nothing here measures the scene. What can be shown is what EUCO did and what its partners said, and the ledger above shows which parts are backed.",
  },
  {
    statement: "That collaboration rose across the city.",
    why: "It needs a count of joint projects before and after, from several organisations. I have one joint concert.",
  },
  {
    statement: "That an Italian consulate was involved.",
    why: "The partner is the Italian Institute of Culture in Edinburgh, a cultural body. I use that name everywhere.",
  },
  {
    statement: "That 285 payments means 285 tickets, or 285 people.",
    why: "Payments and tickets are different units: one payment can cover several tickets, and one person can pay more than once.",
  },
];
