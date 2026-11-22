import { CONCERTS, TENURE, formatConcertDate } from "@/data/euco-impact/concerts";

/** The concert list by season. Badges say what each concert can and cannot support. */
export default function ConcertList() {
  const seasons = Array.from(new Set(CONCERTS.map((c) => c.season)));
  return (
    <div>
      {seasons.map((s) => (
        <div key={s} className="mb-8 last:mb-0">
          <h3 className="in-label m-0 mb-1 !text-[0.8rem]">{s}</h3>
          <ol className="m-0 list-none border-t border-[var(--line)] p-0">
            {CONCERTS.filter((c) => c.season === s).map((c) => (
              <li key={c.date} className={`grid gap-x-6 gap-y-1 border-b border-[var(--line)] py-3.5 sm:grid-cols-[9.5rem_minmax(0,1fr)] ${c.inTenure ? "" : "opacity-70"}`}>
                <time dateTime={c.date} className="in-label pt-0.5">{formatConcertDate(c.date)}</time>
                <div>
                  <p className="m-0 text-[1.05rem] font-semibold leading-snug">{c.title}</p>
                  {c.partner ? <p className="m-0 mt-1 text-[0.95rem] leading-snug text-[var(--signal-2)]">With {c.partner}</p> : null}
                  <p className="in-label m-0 mt-1.5">
                    {[c.inTenure ? null : "before my role", c.inSalesWindow ? "inside the Stripe export" : null].filter(Boolean).join(", ") || "in my role, outside the Stripe export"}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ))}
      <p className="in-label mt-6 max-w-[62ch] leading-relaxed">
        Dates are from EUCO&rsquo;s own concert list. My role dates ({TENURE.label}) decide which are marked &ldquo;before my role&rdquo;. All were at the Reid Concert Hall.
      </p>
    </div>
  );
}
