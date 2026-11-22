"use client";

import type { ReactNode } from "react";

/** Small shared pieces for the VC jobs page. Navy ground, yellow signal, mono for readouts. */

export function Panel({ title, note, children, className = "" }: { title?: string; note?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-md border border-white/15 bg-white/[0.04] p-5 md:p-6 ${className}`}>
      {title && <h3 className="text-lg font-bold text-white mb-1">{title}</h3>}
      {note && <p className="text-sm text-white/60 mb-4 max-w-[64ch]">{note}</p>}
      {children}
    </div>
  );
}

export function Chip({ pressed, onClick, children, title }: { pressed?: boolean; onClick: () => void; children: ReactNode; title?: string }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={title}
      onClick={onClick}
      className={`rounded border px-3 py-1.5 text-sm transition-colors ${
        pressed ? "border-yellow bg-yellow text-navy font-semibold" : "border-white/25 text-white/80 hover:border-white/60 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

export function Readout({ label, children, tone = "plain" }: { label: string; children: ReactNode; tone?: "plain" | "good" | "warn" | "bad" }) {
  const c = tone === "good" ? "text-[#7be0b0]" : tone === "warn" ? "text-yellow" : tone === "bad" ? "text-[#ff9a8a]" : "text-white";
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2 border-b border-white/10 last:border-0 text-sm">
      <dt className="text-white/55">{label}</dt>
      <dd className={`font-mono text-[13px] break-all ${c}`}>{children}</dd>
    </div>
  );
}

export function Tag({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "good" | "warn" | "bad" }) {
  const c =
    tone === "good" ? "border-[#7be0b0]/50 text-[#7be0b0]" : tone === "warn" ? "border-yellow/60 text-yellow" : tone === "bad" ? "border-[#ff9a8a]/60 text-[#ff9a8a]" : "border-white/25 text-white/70";
  return <span className={`inline-block rounded border px-2 py-0.5 font-mono text-[11px] ${c}`}>{children}</span>;
}

export function Honest({ children }: { children: ReactNode }) {
  return <p className="mt-4 border-l-2 border-yellow/60 pl-4 text-sm text-white/65 max-w-[68ch] [&_code]:text-[0.85em] [&_code]:font-mono [&_code]:text-white/85">{children}</p>;
}

export function Code({ children, label }: { children: string; label?: string }) {
  return (
    <figure className="my-0">
      {label && <figcaption className="mb-1 text-xs text-white/50">{label}</figcaption>}
      <pre className="overflow-x-auto rounded-md border border-white/15 bg-black/30 p-4 font-mono text-[13px] leading-relaxed text-white/85">
        <code>{children}</code>
      </pre>
    </figure>
  );
}
