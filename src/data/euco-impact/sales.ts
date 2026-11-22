/**
 * SALES DATA: the output of tools/euco-impact/analyse_stripe.py, written to sales.json.
 * While that file holds { "empty": true } the page shows the empty state and invents nothing.
 * Aggregates only: no names, e-mail addresses or payment IDs are ever in it.
 */
import raw from "./sales.json";

export interface EventSales {
  id: string;
  label: string;
  concertDate: string | null;
  payments: number;
  gross: number;
  fees: number;
  net: number;
  refunds: number;
  refundCount: number;
  firstSale: string;
  lastSale: string;
  daysOnSale: number;
  avgPayment: number;
  medianLeadDays: number | null;
  shareLast7Days: number | null;
  shareLast24Hours: number | null;
  afterConcert: number;
}

export interface SalesData {
  generated: string;
  synthetic: boolean;
  source: { rows: number; salesCounted: number; refundsCounted: number; setAside: Record<string, number>; from: string | null; to: string | null; currency: string[] | null; timeZone: string };
  totals: { payments: number; gross: number; fees: number; net: number; refunds: number; feeRatePct: number | null; avgPayment: number };
  byEvent: EventSales[];
  leadCurves: Record<string, { daysBefore: number; share: number }[]>;
  priceMix: { amount: number; payments: number; gross: number }[];
  weekHours: number[][];
  dailyGross: { date: string; gross: number }[];
}

function isSales(x: unknown): x is SalesData {
  const d = x as Partial<SalesData> | null;
  return !!d && Array.isArray(d.byEvent) && !!d.totals && Array.isArray(d.weekHours) && d.weekHours.length === 7 && !!d.source;
}

/** The loaded data, or null while sales.json is still the empty placeholder. */
export const SALES: SalesData | null = isSales(raw) ? raw : null;
