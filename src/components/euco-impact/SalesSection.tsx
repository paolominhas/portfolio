import { SALES } from "@/data/euco-impact/sales";
import SalesExplorer from "./SalesExplorer";

const VIEWS: [string, string][] = [
  ["Each concert", "gross, number of payments, average payment, refunds and how long it was on sale"],
  ["How far ahead people bought", "the share of buyers who paid 28, 21, 14, 7, 3 and 1 days out, per concert"],
  ["When people paid", "payments by weekday and hour, in London time"],
  ["What people paid", "the most common amounts, to see the ticket mix"],
];

/** Renders the charts if sales.json has been generated, otherwise says plainly that they are not yet. */
export default function SalesSection() {
  if (SALES) return <SalesExplorer data={SALES} />;
  return (
    <div>
      <p className="in-prose m-0">
        This page does not yet show any per-concert sales. The only totals I have are for the whole season, in the section above, and I will not guess a split. A small Python tool on my own machine turns the Stripe export into the figures below, and this section then fills in on the next build.
      </p>
      <ul className="m-0 mt-6 list-none border-t border-[var(--line)] p-0">
        {VIEWS.map(([t, d]) => (
          <li key={t} className="grid gap-x-6 border-b border-[var(--line)] py-3 sm:grid-cols-[13rem_minmax(0,1fr)]">
            <p className="m-0 font-semibold">{t}</p>
            <p className="m-0 text-[0.95rem] leading-relaxed text-[var(--ink-2)]">{d}</p>
          </li>
        ))}
      </ul>
      <pre className="mt-6 overflow-x-auto border border-[var(--line)] bg-[var(--ground-deep)] p-4 text-[0.8rem] leading-relaxed" tabIndex={0}><code>{`python tools/euco-impact/analyse_stripe.py stripe-export.csv \\
  --events tools/euco-impact/events.json \\
  --out src/data/euco-impact/sales.json`}</code></pre>
      <p className="in-label mt-4 max-w-[62ch] leading-relaxed">
        The output holds counts and money totals only. It never contains names, e-mail addresses or payment IDs, so it is safe to publish.
      </p>
    </div>
  );
}
