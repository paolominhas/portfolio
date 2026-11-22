/**
 * EUCO IMPACT: the figures the page is allowed to show as facts.
 *
 * SOURCES
 *   stripe      The Stripe activity export for 8 Oct 2025 to 31 Mar 2026 (payouts excluded),
 *               worked up in the season sales report.
 *   treasurer   Programme printing invoices and the sponsorship bank transfer. These are off
 *               Stripe: the printing was deducted from the Semester 2 payout, the sponsorship
 *               arrived as a separate transfer.
 *
 * Money is held in pence so the sums below are exact. `reconcile()` runs when this
 * module loads, so a mistyped figure stops the build instead of reaching the page.
 */

export const SEASON = {
  label: "2025–26",
  from: "2025-10-08",
  to: "2026-03-31",
  fromLabel: "8 October 2025",
  toLabel: "31 March 2026",
};

export const MONEY = {
  payments: 285,
  grossPence: 297_900,
  stripeFeesPence: 10_731,
  stripeNetPence: 287_169,
  programmesSem1Pence: 16_639,
  programmesSem2Pence: 16_339,
  programmesTotalPence: 32_978,
  sponsorPence: 20_000,
  sponsorName: "Stringers of Edinburgh",
  trueNetPence: 274_191,
};

export function reconcile(m = MONEY): string[] {
  const problems: string[] = [];
  const check = (ok: boolean, msg: string) => { if (!ok) problems.push(msg); };
  check(m.grossPence - m.stripeFeesPence === m.stripeNetPence, "gross − fees ≠ Stripe net");
  check(m.programmesSem1Pence + m.programmesSem2Pence === m.programmesTotalPence, "programme costs do not add up");
  check(m.stripeNetPence - m.programmesTotalPence + m.sponsorPence === m.trueNetPence, "Stripe net − programmes + sponsor ≠ true net");
  return problems;
}
{
  const problems = reconcile();
  if (problems.length) throw new Error(`euco-impact/facts.ts does not reconcile: ${problems.join("; ")}`);
}

/** Pence to a display string: 297900 -> "£2,979.00". */
export function gbp(pence: number, opts: { sign?: boolean } = {}): string {
  const neg = pence < 0;
  const abs = Math.abs(pence);
  const body = `£${Math.floor(abs / 100).toLocaleString("en-GB")}.${String(abs % 100).padStart(2, "0")}`;
  if (neg) return `−${body}`;
  return opts.sign && pence > 0 ? `+${body}` : body;
}

const pct = (a: number, b: number, dp = 2) => Number(((a / b) * 100).toFixed(dp));

/** Arithmetic on the figures above. Each one shows its working on the page. */
export const DERIVED = {
  feeRatePct: pct(MONEY.stripeFeesPence, MONEY.grossPence), // 107.31 / 2,979.00
  averagePaymentPence: Math.round(MONEY.grossPence / MONEY.payments), // 2,979.00 / 285
  averageFeePence: Math.round(MONEY.stripeFeesPence / MONEY.payments),
  programmesShareOfGrossPct: pct(MONEY.programmesTotalPence, MONEY.grossPence, 1),
  sponsorShareOfProgrammesPct: pct(MONEY.sponsorPence, MONEY.programmesTotalPence, 1),
  keptShareOfGrossPct: pct(MONEY.trueNetPence, MONEY.grossPence, 1),
  netProgrammeCostPence: MONEY.programmesTotalPence - MONEY.sponsorPence,
};

export interface WaterfallRow {
  id: string;
  label: string;
  note: string;
  /** signed change in pence (for "total" rows, the running total itself) */
  delta: number;
  kind: "start" | "down" | "up" | "subtotal" | "total";
  /** running total after this row */
  after: number;
}

export function waterfall(m = MONEY): WaterfallRow[] {
  const rows: WaterfallRow[] = [];
  let run = 0;
  const push = (r: Omit<WaterfallRow, "after">) => {
    run = r.kind === "subtotal" || r.kind === "total" ? r.delta : run + r.delta;
    rows.push({ ...r, after: run });
  };
  push({ id: "gross", label: "Charged to customers", note: `${m.payments} payments`, delta: m.grossPence, kind: "start" });
  push({ id: "fees", label: "Stripe processing fees", note: `${DERIVED.feeRatePct}% of gross`, delta: -m.stripeFeesPence, kind: "down" });
  push({ id: "stripe-net", label: "Arrived from Stripe", note: "after fees", delta: m.stripeNetPence, kind: "subtotal" });
  push({ id: "programmes", label: "Programme printing, both semesters", note: `${gbp(m.programmesSem1Pence)} + ${gbp(m.programmesSem2Pence)}`, delta: -m.programmesTotalPence, kind: "down" });
  push({ id: "sponsor", label: `${m.sponsorName} sponsorship`, note: "towards programme printing", delta: m.sponsorPence, kind: "up" });
  push({ id: "true-net", label: "Kept by the orchestra", note: "true net", delta: m.trueNetPence, kind: "total" });
  return rows;
}
