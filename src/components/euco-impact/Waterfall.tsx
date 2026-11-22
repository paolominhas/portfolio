import { MONEY, gbp, waterfall } from "@/data/euco-impact/facts";

/**
 * Where the season's takings went, as bars you can follow down the page.
 * Plain HTML and CSS rather than SVG so the labels stay readable on a phone.
 * The hatched bars take money away, the plain bars are running totals.
 */
export default function Waterfall() {
  const rows = waterfall();
  const max = Math.max(...rows.map((r) => Math.max(r.after, r.after - r.delta)));
  const pctOf = (n: number) => `${(n / max) * 100}%`;

  return (
    <figure className="m-0">
      <ol className="m-0 list-none p-0" aria-label="From gross takings to what the orchestra kept">
        {rows.map((r) => {
          const isTotal = r.kind === "start" || r.kind === "subtotal" || r.kind === "total";
          const before = r.after - r.delta;
          const left = isTotal ? 0 : Math.min(before, r.after);
          const width = isTotal ? r.after : Math.abs(r.delta);
          const final = r.kind === "total";
          return (
            <li key={r.id} className="grid gap-x-6 gap-y-1.5 border-b border-[var(--line)] py-4 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:items-center">
              <div>
                <p className="m-0 text-[1rem] font-semibold leading-snug">{r.label}</p>
                <p className="in-label m-0 mt-0.5">{r.note}</p>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-3">
                <div className="relative h-7 bg-[color-mix(in_srgb,var(--plate)_70%,transparent)]" aria-hidden="true">
                  <span
                    className="absolute top-0 block h-full"
                    style={{
                      left: pctOf(left),
                      width: pctOf(width),
                      minWidth: 3,
                      background: final
                        ? "var(--signal)"
                        : r.kind === "down"
                          ? "repeating-linear-gradient(135deg, var(--ink-2) 0 2px, transparent 2px 6px)"
                          : r.kind === "up"
                            ? "var(--signal-2)"
                            : "color-mix(in srgb, var(--ink-2) 55%, var(--plate))",
                      outline: r.kind === "down" ? "1px solid var(--ink-2)" : undefined,
                    }}
                  />
                </div>
                <p className="m-0 text-right font-[family-name:var(--font-mono)] text-[0.9rem] tabular-nums">
                  {isTotal ? gbp(r.delta) : gbp(r.delta, { sign: true })}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      <figcaption className="in-label mt-4 max-w-[62ch] leading-relaxed">
        Stripe activity export, payouts excluded, 8 October 2025 to 31 March 2026 ({MONEY.payments} payments). Printing and sponsorship are off Stripe, from treasurer records.
      </figcaption>
    </figure>
  );
}
