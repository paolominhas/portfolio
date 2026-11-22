"use client";

import { useState } from "react";
import type { SalesData } from "@/data/euco-impact/sales";
import { gbp } from "@/data/euco-impact/facts";

const pounds = (n: number) => gbp(Math.round(n * 100));
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const pc = (x: number | null) => (x == null ? "n/a" : `${Math.round(x * 100)}%`);

function Kpi({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="border-t border-[var(--line)] pt-3">
      <p className="in-label m-0">{label}</p>
      <p className="in-display m-0 mt-1 text-[length:var(--step-2)]" style={{ lineHeight: 1 }}>{value}</p>
      {note ? <p className="in-label m-0 mt-1">{note}</p> : null}
    </div>
  );
}

/** Charts built from sales.json. Every figure is computed by the tool, nothing is typed here. */
export default function SalesExplorer({ data }: { data: SalesData }) {
  const withCurves = data.byEvent.filter((e) => data.leadCurves[e.id]);
  const [pick, setPick] = useState<string | null>(withCurves[0]?.id ?? null);
  const picked = withCurves.find((e) => e.id === pick) ?? null;
  const curve = picked ? data.leadCurves[picked.id] : null;
  const maxGross = Math.max(...data.byEvent.map((e) => e.gross), 1);
  const heatMax = Math.max(...data.weekHours.flat(), 1);
  const maxPrice = Math.max(...data.priceMix.map((p) => p.payments), 1);

  return (
    <div className="flex flex-col gap-12">
      {data.synthetic && (
        <p role="note" className="m-0 border border-[var(--signal)] p-4 text-[0.95rem] leading-relaxed">
          <strong>Synthetic test data.</strong> These charts are drawn from made-up payments to show the layout. They are not EUCO&rsquo;s sales.
        </p>
      )}

      <div className="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-4">
        <Kpi label="Payments" value={String(data.totals.payments)} note={`${data.source.from ?? "?"} to ${data.source.to ?? "?"}`} />
        <Kpi label="Gross" value={pounds(data.totals.gross)} />
        <Kpi label="Stripe fee rate" value={data.totals.feeRatePct == null ? "n/a" : `${data.totals.feeRatePct}%`} note={`${pounds(data.totals.fees)} in fees`} />
        <Kpi label="Average payment" value={pounds(data.totals.avgPayment)} />
      </div>

      <section aria-labelledby="se-events">
        <h3 id="se-events" className="m-0 mb-4 text-[1.15rem] font-semibold">Each concert</h3>
        <ul className="m-0 list-none border-t border-[var(--line)] p-0">
          {data.byEvent.map((e) => (
            <li key={e.id} className="grid gap-x-6 gap-y-2 border-b border-[var(--line)] py-4 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
              <div>
                <p className="m-0 font-semibold leading-snug">{e.label}</p>
                <p className="in-label m-0 mt-0.5">{e.concertDate ?? "no concert date given"}, {e.payments} payments</p>
              </div>
              <div>
                <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-3">
                  <div className="h-5 bg-[color-mix(in_srgb,var(--plate)_70%,transparent)]" aria-hidden="true">
                    <div className="h-full bg-[var(--signal)]" style={{ width: `${(e.gross / maxGross) * 100}%`, minWidth: 2 }} />
                  </div>
                  <p className="m-0 text-right font-[family-name:var(--font-mono)] text-[0.9rem] tabular-nums">{pounds(e.gross)}</p>
                </div>
                <p className="in-label m-0 mt-1.5">
                  average {pounds(e.avgPayment)}, on sale {e.daysOnSale} days
                  {e.refundCount ? `, ${e.refundCount} refunded (${pounds(e.refunds)})` : ""}
                  {e.afterConcert ? `, ${e.afterConcert} paid after the concert date` : ""}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="se-lead">
        <h3 id="se-lead" className="m-0 mb-2 text-[1.15rem] font-semibold">How far ahead people bought</h3>
        {withCurves.length === 0 ? (
          <p className="in-prose m-0">Add concert dates to the events file and re-run the tool to see this curve.</p>
        ) : (
          <>
            <div role="group" aria-label="Choose a concert" className="mb-5 flex flex-wrap gap-2">
              {withCurves.map((e) => (
                <button key={e.id} type="button" className="in-chip" aria-pressed={pick === e.id} onClick={() => setPick(e.id)}>
                  {e.label}
                </button>
              ))}
            </div>
            {picked && curve ? (
              <div>
                <p className="in-prose m-0 mb-3" style={{ fontSize: "0.98rem" }}>
                  Share of {picked.label} payments made at least this many days before the concert. The middle payment was made {picked.medianLeadDays} days before the concert; {pc(picked.shareLast7Days)} came in the final week and {pc(picked.shareLast24Hours)} in the final 24 hours.
                </p>
                <ul className="m-0 list-none p-0" aria-label={`Lead time for ${picked.label}`}>
                  {curve.map((p) => (
                    <li key={p.daysBefore} className="grid grid-cols-[6.5rem_minmax(0,1fr)_3rem] items-center gap-3 py-1">
                      <span className="in-label">{p.daysBefore === 0 ? "on the day" : `${p.daysBefore}+ days out`}</span>
                      <span className="block h-3.5 bg-[color-mix(in_srgb,var(--plate)_70%,transparent)]" aria-hidden="true">
                        <span className="block h-full bg-[var(--signal-2)]" style={{ width: `${p.share * 100}%` }} />
                      </span>
                      <span className="text-right font-[family-name:var(--font-mono)] text-[0.8rem] tabular-nums">{pc(p.share)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        )}
      </section>

      <section aria-labelledby="se-week">
        <h3 id="se-week" className="m-0 mb-2 text-[1.15rem] font-semibold">When people paid</h3>
        <p className="in-prose m-0 mb-3" style={{ fontSize: "0.98rem" }}>Payments by weekday and hour, London time. Brighter cells have more payments.</p>
        <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Payments by weekday and hour, scrollable">
          <table className="w-full min-w-[34rem] table-fixed border-collapse text-[0.7rem]">
            <thead>
              <tr>
                <th scope="col" className="w-10" />
                {Array.from({ length: 8 }, (_, i) => (
                  <th key={i} scope="colgroup" colSpan={3} className="in-label text-left !text-[0.62rem] font-normal">{String(i * 3).padStart(2, "0")}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.weekHours.map((row, d) => (
                <tr key={d}>
                  <th scope="row" className="in-label pr-2 text-left font-normal">{DAYS[d]}</th>
                  {row.map((n, h) => (
                    <td key={h} title={`${DAYS[d]} ${String(h).padStart(2, "0")}:00, ${n} payments`} className="h-5 border border-[var(--ground)] p-0" style={{ background: n ? `color-mix(in srgb, var(--signal) ${Math.max(14, Math.round((n / heatMax) * 100))}%, var(--plate))` : "var(--plate)" }}>
                      <span className="sr-only">{n}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="se-price">
        <h3 id="se-price" className="m-0 mb-2 text-[1.15rem] font-semibold">What people paid</h3>
        <p className="in-prose m-0 mb-3" style={{ fontSize: "0.98rem" }}>The most common payment amounts. An amount is usually a ticket type times a quantity, so the ticket mix is read from the platform&rsquo;s orders, not guessed from here.</p>
        <ul className="m-0 list-none p-0">
          {data.priceMix.map((p) => (
            <li key={p.amount} className="grid grid-cols-[4.5rem_minmax(0,1fr)_7rem] items-center gap-3 py-1">
              <span className="font-[family-name:var(--font-mono)] text-[0.85rem] tabular-nums">{pounds(p.amount)}</span>
              <span className="block h-3.5 bg-[color-mix(in_srgb,var(--plate)_70%,transparent)]" aria-hidden="true">
                <span className="block h-full bg-[var(--signal)]" style={{ width: `${(p.payments / maxPrice) * 100}%`, minWidth: 2 }} />
              </span>
              <span className="text-right font-[family-name:var(--font-mono)] text-[0.8rem] tabular-nums">{p.payments} payments</span>
            </li>
          ))}
        </ul>
      </section>

      <p className="in-label m-0 max-w-[62ch] leading-relaxed">
        Generated {data.generated} from {data.source.rows} export rows: {data.source.salesCounted} sales and {data.source.refundsCounted} {data.source.refundsCounted === 1 ? "refund" : "refunds"} counted
        {Object.keys(data.source.setAside).length ? `; set aside as not sales: ${Object.entries(data.source.setAside).map(([k, v]) => `${k} ×${v}`).join(", ")}` : ""}.
      </p>
    </div>
  );
}
