"use client";

import { useState } from "react";
import { CLAIMS, STATUS_LABEL, type ClaimStatus } from "@/data/euco-impact/claims";
import { StatusBadge } from "./ui";

const ORDER: ClaimStatus[] = ["documented", "needs-figure", "needs-partner"];

/** The claims ledger with a filter. With no filter chosen every claim shows. */
export default function Ledger() {
  const [only, setOnly] = useState<ClaimStatus | null>(null);
  const shown = CLAIMS.filter((c) => !only || c.status === only);
  const count = (s: ClaimStatus) => CLAIMS.filter((c) => c.status === s).length;

  return (
    <div>
      <div role="group" aria-label="Filter claims by evidence" className="mb-6 flex flex-wrap gap-2">
        <button type="button" className="in-chip" aria-pressed={only === null} onClick={() => setOnly(null)}>
          All <small>{CLAIMS.length}</small>
        </button>
        {ORDER.map((s) => (
          <button key={s} type="button" className="in-chip" aria-pressed={only === s} onClick={() => setOnly(only === s ? null : s)}>
            {STATUS_LABEL[s]} <small>{count(s)}</small>
          </button>
        ))}
      </div>
      <p className="sr-only" role="status" aria-live="polite">{`Showing ${shown.length} of ${CLAIMS.length} claims`}</p>
      <ul className="m-0 list-none border-t border-[var(--line)] p-0">
        {shown.map((c) => (
          <li key={c.id} className="border-b border-[var(--line)] py-5">
            <StatusBadge status={c.status} />
            <p className="m-0 mt-2.5 max-w-[62ch] text-[1.05rem] font-semibold leading-snug">{c.claim}</p>
            <p className="m-0 mt-2 max-w-[62ch] text-[0.95rem] leading-relaxed text-[var(--ink-2)]">
              <span className="text-[var(--ink)]">Evidence: </span>{c.evidence}
            </p>
            {c.next ? (
              <p className="m-0 mt-1.5 max-w-[62ch] text-[0.95rem] leading-relaxed text-[var(--ink-2)]">
                <span className="text-[var(--ink)]">To do: </span>{c.next}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
