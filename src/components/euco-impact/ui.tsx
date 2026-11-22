import type { ReactNode } from "react";
import type { ClaimStatus } from "@/data/euco-impact/claims";
import { STATUS_LABEL } from "@/data/euco-impact/claims";

/** One titled band of the page. The id lets the contents list link to it. */
export function Section({ id, title, lede, children }: { id: string; title: string; lede?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24 border-t border-[var(--line)] py-14 md:py-20">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <header>
          <h2 id={`${id}-h`} className="in-display text-[length:var(--step-2)] md:text-[length:var(--step-3)]" style={{ lineHeight: 1 }}>{title}</h2>
          {lede ? <p className="in-prose mt-5">{lede}</p> : null}
        </header>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}

/** The evidence label. Colour is never the only cue: the words carry it. */
export function StatusBadge({ status }: { status: ClaimStatus }) {
  const tone =
    status === "documented"
      ? "border-[var(--signal-2)] text-[var(--signal-2)]"
      : status === "needs-figure"
        ? "border-[var(--signal)] text-[var(--signal)]"
        : "border-[var(--ink-2)] text-[var(--ink-2)]";
  return <span className={`inline-block whitespace-nowrap rounded-[2px] border px-1.5 py-px font-[family-name:var(--font-mono)] text-[0.72rem] leading-snug ${tone}`}>{STATUS_LABEL[status]}</span>;
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="in-label mt-4 max-w-[62ch] leading-relaxed">{children}</p>;
}
