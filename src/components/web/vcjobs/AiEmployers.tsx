"use client";

import { useId, useMemo, useState } from "react";
import { AI_CATEGORIES, aiRegistry, type AiEvidence } from "@/data/vc-jobs/ai";
import { Chip, Honest, Panel, Tag } from "./ui";

const EV_LABEL: Record<AiEvidence, string> = { seen: "Board seen", named: "Named", candidate: "From my knowledge", verified: "Verified" };
const EV_TONE: Record<AiEvidence, "good" | "warn" | "plain"> = { seen: "good", named: "warn", candidate: "plain", verified: "good" };
const PAGE = 30;

export default function AiEmployers() {
  const id = useId();
  const [cat, setCat] = useState("ALL");
  const [mode, setMode] = useState<"ALL" | "auto" | "manual">("ALL");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(PAGE);

  const employers = aiRegistry.employers;
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    employers.forEach((e) => (c[e.category] = (c[e.category] ?? 0) + 1));
    return c;
  }, [employers]);
  const shown = useMemo(() => {
    const s = q.toLowerCase();
    return employers.filter(
      (e) =>
        (cat === "ALL" || e.category === cat) &&
        (mode === "ALL" || (mode === "auto") === e.boards.length > 0) &&
        (!s || e.name.toLowerCase().includes(s) || e.domain.includes(s) || e.offices.some((o) => o.toLowerCase().includes(s)) || e.angle.toLowerCase().includes(s)),
    );
  }, [employers, cat, mode, q]);
  const nAuto = employers.filter((e) => e.boards.length).length;

  return (
    <Panel
      title={`${employers.length} employers in ${AI_CATEGORIES.length} groups, worldwide`}
      note={`${nAuto} have a job-board address the scraper can read; the rest are links to open yourself. The list is from my own knowledge to June 2026, with the evidence for each marked. Search a city to see who has an office there.`}
    >
      <div className="flex flex-wrap gap-2 mb-3" role="group" aria-label="Kind of employer">
        <Chip pressed={cat === "ALL"} onClick={() => { setCat("ALL"); setOpen(PAGE); }}>All ({employers.length})</Chip>
        {AI_CATEGORIES.map((c) => (
          <Chip key={c.id} pressed={cat === c.id} onClick={() => { setCat(c.id); setOpen(PAGE); }}>{c.label} ({counts[c.id] ?? 0})</Chip>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Can the scraper read it?">
        <Chip pressed={mode === "ALL"} onClick={() => setMode("ALL")}>Any</Chip>
        <Chip pressed={mode === "auto"} onClick={() => setMode("auto")}>Scraper reads the board ({nAuto})</Chip>
        <Chip pressed={mode === "manual"} onClick={() => setMode("manual")}>Open the page yourself ({employers.length - nAuto})</Chip>
      </div>
      <label htmlFor={`${id}-q`} className="sr-only">Search employers</label>
      <input id={`${id}-q`} value={q} onChange={(e) => { setQ(e.target.value); setOpen(PAGE); }} placeholder="Search by name, city or kind of work (try Zurich, photonics, weather)" className="in-field !text-base !py-2 mb-4" autoComplete="off" />
      <p className="text-sm text-white/60 mb-2" aria-live="polite">{shown.length} shown</p>
      <ul className="divide-y divide-white/10 border-y border-white/10">
        {shown.slice(0, open).map((e) => (
          <li key={e.id} className="py-3">
            <details>
              <summary className="cursor-pointer list-none flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold text-white">{e.name}</span>
                <Tag tone={EV_TONE[e.evidence]}>{EV_LABEL[e.evidence]}</Tag>
                {e.boards.length > 0 && <Tag>board</Tag>}
                <span className="text-xs text-white/50">{aiRegistry.categories[e.category]?.label}</span>
                <span className="text-xs text-white/50 font-mono">{e.offices.slice(0, 4).join(", ")}{e.offices.length > 4 ? ` +${e.offices.length - 4}` : ""}</span>
              </summary>
              <div className="mt-2 text-sm text-white/75 max-w-[72ch] space-y-2">
                <p>{e.angle}</p>
                <p className="text-white/60">{e.evidence_note}</p>
                <p className="flex flex-wrap gap-x-4 gap-y-1">
                  <a className="in-link font-mono text-[13px]" href={e.careers_url ?? `https://${e.domain}`} target="_blank" rel="noopener noreferrer">{(e.careers_url ?? e.domain).replace(/^https:\/\//, "")}</a>
                  {e.grad_url && <a className="in-link font-mono text-[13px]" href={e.grad_url} target="_blank" rel="noopener noreferrer">graduate pages</a>}
                </p>
                {e.boards.length > 0 && <p className="font-mono text-[12px] text-white/50 break-all">{e.boards.join("  ")}</p>}
                {e.boards.length > 0 && <p className="font-mono text-[12px] text-white/50">vcjobs ai run --employer {e.id}</p>}
              </div>
            </details>
          </li>
        ))}
        {shown.length === 0 && <li className="py-4 text-white/60">No employer matches. Clear a filter or the search box.</li>}
      </ul>
      {shown.length > open && (
        <div className="mt-4"><Chip onClick={() => setOpen((n) => n + PAGE)}>Show {Math.min(PAGE, shown.length - open)} more</Chip></div>
      )}
      <dl className="mt-5 grid md:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
        {(["seen", "named", "candidate", "verified"] as AiEvidence[]).map((e) => (
          <div key={e} className="rounded border border-white/10 p-3">
            <dt className="mb-1"><Tag tone={EV_TONE[e]}>{EV_LABEL[e]}</Tag></dt>
            <dd className="text-white/70">{aiRegistry.evidence_levels[e]}</dd>
          </div>
        ))}
      </dl>
      <Honest>
        &ldquo;Exhaustive&rdquo; here means everything I could name from my own knowledge, grouped and labelled. It is not a count of every AI employer, which nobody has. A company I missed, or one that appeared after June 2026, is one JSON entry away: add it to <code>data/ai_employers.json</code>. Only the employers marked &ldquo;Board seen&rdquo; had a job-board address appear in a search result; every other board address is a guess until <code>vcjobs ai verify</code> confirms it on your machine.
      </Honest>
    </Panel>
  );
}
