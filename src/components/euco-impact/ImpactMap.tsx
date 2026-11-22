import { RIPPLE } from "@/data/euco-impact/copy";
import { StatusBadge } from "./ui";

/**
 * Three columns on a wide screen: what I did, what it left that I can show, the wider
 * effect that someone else would have to confirm. Stacked on a phone, with the column
 * names repeated so the meaning survives.
 */
export default function ImpactMap() {
  return (
    <ol className="m-0 list-none border-t border-[var(--line)] p-0">
      {RIPPLE.map((r) => (
        <li key={r.did} className="grid gap-x-8 gap-y-4 border-b border-[var(--line)] py-6 lg:grid-cols-3">
          <div>
            <p className="in-label m-0 mb-1.5">What I did</p>
            <p className="m-0 text-[1.05rem] font-semibold leading-snug">{r.did}</p>
          </div>
          <div>
            <p className="in-label m-0 mb-1.5">What it left behind</p>
            <p className="m-0 mb-2 text-[0.98rem] leading-relaxed text-[var(--ink-2)]">{r.result}</p>
            <StatusBadge status={r.resultEvidence} />
          </div>
          <div>
            <p className="in-label m-0 mb-1.5">The wider effect, to test</p>
            <p className="m-0 mb-2 text-[0.98rem] leading-relaxed text-[var(--ink-2)]">{r.wider}</p>
            <StatusBadge status={r.widerEvidence} />
          </div>
        </li>
      ))}
    </ol>
  );
}
