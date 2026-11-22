/**
 * COPY: the wording of the page, kept apart from the layout so it is easy to rewrite in
 * your own voice. First-person drafts. Anything that states a fact is backed in claims.ts
 * or facts.ts; if you change a fact here, change it there too.
 */
import { DERIVED, MONEY, gbp } from "./facts";

export const TITLE = "EUCO Outreach Impact: The Italian Institute Partnership and a Season of Sales";
export const DESCRIPTION =
  "What I did as Fundraising and Alumni Manager of the Edinburgh University Chamber Orchestra, the sales data behind a season of concerts, and a plain account of what is proven, what still needs a figure and what I can't claim.";

export const INTRO = [
  "As Fundraising and Alumni Manager of the Edinburgh University Chamber Orchestra I negotiated and managed a partnership with the Italian Institute of Culture in Edinburgh, which led to a joint concert with the Roma Tre Orchestra in March 2026. I also built the ticketing platform that records every sale per concert.",
  "This page puts the evidence in one place. It separates what I can show from what I believe happened, because a number I cannot defend is worth less than no number.",
];

export const CONTENTS: [string, string][] = [
  ["money", "The season's money"],
  ["concerts", "The concerts"],
  ["sales", "Sales, concert by concert"],
  ["partnership", "The Italian partnership"],
  ["ripple", "What it may have changed"],
  ["ledger", "Claims ledger"],
  ["limits", "What I can't claim"],
  ["method", "How the numbers are made"],
  ["roles", "Where this applies"],
];

export const MONEY_LEDE = `Every sale of the 2025–26 season that passed through Stripe, followed down to what the orchestra kept.`;

export const MONEY_NOTES = [
  `Processing fees were ${DERIVED.feeRatePct}% of what customers paid (${gbp(MONEY.stripeFeesPence)} ÷ ${gbp(MONEY.grossPence)}), an average of ${gbp(DERIVED.averageFeePence)} on each of ${MONEY.payments} payments. The average payment was ${gbp(DERIVED.averagePaymentPence)}.`,
  `Programme printing came to ${gbp(MONEY.programmesTotalPence)}, ${DERIVED.programmesShareOfGrossPct}% of takings. The ${gbp(MONEY.sponsorPence)} from ${MONEY.sponsorName} covered ${DERIVED.sponsorShareOfProgrammesPct}% of it, leaving ${gbp(DERIVED.netProgrammeCostPence)} for the orchestra to carry.`,
  `The orchestra kept ${DERIVED.keptShareOfGrossPct}% of what customers paid.`,
  `Treat these as ${MONEY.payments} payments, not tickets: one payment can cover several tickets. Which sales channels fed this Stripe account still needs confirming, so read the total as "sales through Stripe", not "all sales".`,
];

export const CONCERTS_LEDE = "Ten concerts at the Reid Concert Hall since December 2022, and the three the Stripe export can speak about.";

export const SALES_LEDE = "The season total hides the shape of each concert. This is where the shape goes, once the export has been run through the tool.";

export const PARTNERSHIP_LEDE = "What happened, in documents rather than adjectives.";

export const PARTNERSHIP = [
  "On 7 March 2026 EUCO and the Roma Tre Orchestra played together at the Reid Concert Hall, in partnership with the Italian Institute of Culture in Edinburgh. EUCO played Verdi, Respighi and Mascagni; Roma Tre played Donizetti. The listing described it as the orchestra's joint concert celebrating Italian classical music and opera.",
  "In the printed programme the Institute's director called it the “first ever collaboration between the two university orchestras”. That is the sentence I can show an employer, and it is theirs, not mine.",
  "My part was the agreement itself: balancing the Institute's diplomatic and logistical constraints against the orchestra's commercial and reputational goals, then running and ticketing the concert. I have kept in touch since, including at the Festa della Repubblica. That last point is on my CV and I have no document for it yet, so it is marked in the ledger.",
];

export const RIPPLE_LEDE = "Contribution, not causation: what I did, what it left behind that I can point to, and the wider effect that would have to be checked with someone else.";

export interface RippleRow {
  did: string;
  result: string;
  resultEvidence: "documented" | "needs-figure";
  wider: string;
  widerEvidence: "needs-figure" | "needs-partner";
}

export const RIPPLE: RippleRow[] = [
  {
    did: "Negotiated and managed the partnership with the Italian Institute",
    result: "A joint concert with a visiting Italian orchestra, an Italian programme, and the Institute's own words about it in the programme.",
    resultEvidence: "documented",
    wider: "Whether the Institute and Roma Tre repeat or widen the exchange, and whether other institutes follow.",
    widerEvidence: "needs-partner",
  },
  {
    did: "Secured sponsorship for the programmes from a local business",
    result: `${gbp(MONEY.sponsorPence)} from ${MONEY.sponsorName}, which covered ${DERIVED.sponsorShareOfProgrammesPct}% of printing.`,
    resultEvidence: "documented",
    wider: "Whether local sponsors come back and bring others.",
    widerEvidence: "needs-partner",
  },
  {
    did: "Built the ticketing platform, which tags each sale to a concert",
    result: "Per-concert records from now on, which a later committee can compare like with like. Older sales may lack the tag.",
    resultEvidence: "documented",
    wider: "Which concerts sold ahead of the date and which late, and whether donations at checkout beat the old system.",
    widerEvidence: "needs-figure",
  },
  {
    did: "Listed the concerts on Bachtrack and What's On in Edinburgh",
    result: "The listings exist and point to the booking page.",
    resultEvidence: "documented",
    wider: "How many bookings came from them, from website analytics by source.",
    widerEvidence: "needs-figure",
  },
];

export const CONFOUNDERS = [
  "Programme: a well-known Italian programme may sell for its repertoire, whoever arranged it.",
  "Timing: two concerts fell in March 2026, thirteen days apart, and share an audience.",
  "Season-to-season swings: committees, marketing and the student calendar change every year, and I have only one season of figures.",
  "Channel: some sales may have gone through other ticketing systems and not appear in the Stripe export.",
  "The platform itself: a smoother checkout can raise sales without any outreach having changed.",
];

export const METHOD_LEDE = "Everything on the sales side comes from one export and one script, so anyone can check it.";

export const METHOD_STEPS = [
  "Download the Activity export from the Stripe dashboard and keep it on my own computer. It is never uploaded.",
  "Run tools/euco-impact/analyse_stripe.py. It sets aside payouts and other non-sales rows, subtracts refunds separately, converts times to London time, and writes aggregates only.",
  "The page reads the resulting sales.json at build time. If the file is the empty placeholder, the sales section says so.",
];

export const KPIS: [string, string][] = [
  ["Yield per payment", "gross minus fees, divided by payments"],
  ["Fee rate", "fees divided by gross"],
  ["Lead time", "days between payment and concert; the median, and the share inside the last 7 days and 24 hours"],
  ["Ticket mix", "orders by ticket type, from the platform's orders table"],
  ["Donation attach rate", "payments with a donation divided by all payments, for the same concerts in both systems"],
  ["Show-up rate", "tickets scanned at the door divided by tickets sold, from the platform's scan records"],
  ["Capacity used", "tickets scanned divided by seats. It needs the hall's capacity, which I have not confirmed"],
];

export const ROLES_LEDE = "The parts of this work that carry over, and the roles they speak to.";

export const ROLES: [string, string][] = [
  ["Development and fundraising", "Securing and managing a sponsor and an institutional partner, and reporting what the money paid for."],
  ["Partnerships and programming", "Setting up a joint concert across two orchestras and two countries, with the diplomatic care that takes."],
  ["Audience development and marketing", "Reading a sales curve to see when to push, and being straight about what a curve proves."],
  ["Box office and ticketing data", "A platform that records every sale per concert, and a repeatable way to turn it into figures."],
  ["Orchestra and ensemble management", "Running a season for about 30 musicians and a committee of 10, as on my CV, and conducting two of its concerts."],
];
