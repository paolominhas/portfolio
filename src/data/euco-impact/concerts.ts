/**
 * CONCERTS: the Reid Concert Hall concerts on EUCO's own concert list (the sheet that feeds
 * eu-co.co.uk), dates as listed there. Check each against the programmes before quoting one
 * in an application. Two flags are worked out, not typed:
 *   inTenure       falls inside the dates on my CV for the Fundraising and Alumni Manager role
 *   inSalesWindow  falls inside the Stripe export period, so the sales tool can say something about it
 */
import { SEASON } from "./facts";

export const TENURE = { from: "2024-09-01", to: "2026-08-31", label: "Sep 2024 – Aug 2026, as on my CV" };

export interface Concert {
  date: string; // YYYY-MM-DD
  title: string;
  /** a partner ensemble or institution named on the concert listing */
  partner?: string;
}

const RAW: Concert[] = [
  { date: "2022-12-02", title: "Mendelssohn & Smyth" },
  { date: "2023-03-25", title: "Beethoven & Dvořák" },
  { date: "2023-11-24", title: "Fauré & Ravel" },
  { date: "2024-03-19", title: "Beethoven & Ibert" },
  { date: "2024-11-22", title: "Mozart & Beethoven" },
  { date: "2025-03-21", title: "Mendelssohn & Bruch" },
  { date: "2025-11-28", title: "Mendelssohn & Prokofiev" },
  { date: "2026-03-07", title: "A Night in Italy", partner: "Roma Tre Orchestra, in partnership with the Italian Institute of Culture, Edinburgh" },
  { date: "2026-03-20", title: "Aurora Skies" },
  { date: "2026-05-17", title: "From Darkness to Light" },
];

export interface ConcertRow extends Concert {
  inTenure: boolean;
  inSalesWindow: boolean;
  /** season label such as "2025–26" (September to August) */
  season: string;
}

export function seasonOf(date: string): string {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const start = m >= 9 ? y : y - 1;
  return `${start}–${String(start + 1).slice(2)}`;
}

export const CONCERTS: ConcertRow[] = RAW
  .slice()
  .sort((a, b) => a.date.localeCompare(b.date))
  .map((c) => ({
    ...c,
    inTenure: c.date >= TENURE.from && c.date <= TENURE.to,
    inSalesWindow: c.date >= SEASON.from && c.date <= SEASON.to,
    season: seasonOf(c.date),
  }));

export function formatConcertDate(d: string): string {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
