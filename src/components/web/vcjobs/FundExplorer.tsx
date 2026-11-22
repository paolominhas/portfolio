"use client";

import { useId, useMemo, useState } from "react";
import { registry, type Evidence } from "@/data/vc-jobs";
import { Chip, Honest, Panel, Tag } from "./ui";

const EV_LABEL: Record<Evidence, string> = { seen: "Address seen", named: "Named, no address", candidate: "Candidate" };
const EV_TONE: Record<Evidence, "good" | "warn" | "plain"> = { seen: "good", named: "warn", candidate: "plain" };
const PLATFORM_LABEL: Record<string, string> = { getro: "Getro-style paths", consider: "Consider-style paths", custom: "Custom", unknown: "Platform unchecked" };

export default function FundExplorer() {
  const id = useId();
  const [base, setBase] = useState<string>("ALL");
  const [ev, setEv] = useState<Evidence | "ALL">("ALL");
  const [q, setQ] = useState("");

  const funds = registry.funds;
  const counts = useMemo(() => {
    const c: Record<string, number> = { seen: 0, named: 0, candidate: 0 };
    funds.forEach((f) => (c[f.evidence] += 1));
    return c;
  }, [funds]);
  const shown = useMemo(
    () =>
      funds.filter(
        (f) =>
          (base === "ALL" || f.base.includes(base)) &&
          (ev === "ALL" || f.evidence === ev) &&
          (!q || f.name.toLowerCase().includes(q.toLowerCase()) || f.domain.includes(q.toLowerCase())),
      ),
    [funds, base, ev, q],
  );

  return (
    <Panel
      title={`${funds.length} funds, three levels of evidence`}
      note={`The registry is a starting list, checked on ${registry.verified_on}. It says what I actually saw for each fund, so you know which boards to trust and which to probe first.`}
    >
      <div className="flex flex-wrap gap-x-6 gap-y-3 mb-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Where the fund is based">
          {["ALL", "UK", "US", "EU"].map((b) => (
            <Chip key={b} pressed={base === b} onClick={() => setBase(b)}>{b === "ALL" ? "Any base" : b}</Chip>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Evidence level">
          <Chip pressed={ev === "ALL"} onClick={() => setEv("ALL")}>All levels</Chip>
          {(Object.keys(EV_LABEL) as Evidence[]).map((e) => (
            <Chip key={e} pressed={ev === e} onClick={() => setEv(e)}>{EV_LABEL[e]} ({counts[e]})</Chip>
          ))}
        </div>
      </div>
      <label htmlFor={`${id}-q`} className="sr-only">Search funds</label>
      <input id={`${id}-q`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or domain" className="in-field !text-base !py-2 mb-4" autoComplete="off" />
      <p className="text-sm text-white/60 mb-2" aria-live="polite">{shown.length} shown</p>
      <ul className="divide-y divide-white/10 border-y border-white/10">
        {shown.map((f) => (
          <li key={f.id} className="py-3">
            <details>
              <summary className="cursor-pointer list-none flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold text-white">{f.name}</span>
                <Tag tone={EV_TONE[f.evidence]}>{EV_LABEL[f.evidence]}</Tag>
                {f.board_url && <Tag>{PLATFORM_LABEL[f.board_platform] ?? f.board_platform}</Tag>}
                <span className="text-xs text-white/50 font-mono">{f.base.join(" · ")}</span>
              </summary>
              <div className="mt-2 text-sm text-white/75 max-w-[70ch] space-y-2">
                <p>{f.evidence_note}</p>
                {f.board_url && (
                  <p>
                    Board: <a className="in-link font-mono text-[13px]" href={f.board_url} target="_blank" rel="noopener noreferrer">{f.board_url.replace(/^https:\/\//, "")}</a>
                  </p>
                )}
                {f.own_ats.length > 0 && <p className="font-mono text-[13px] break-all">Own careers page: {f.own_ats.join(", ")}</p>}
                <p className="text-white/50 text-xs font-mono">vcjobs probe {f.id}</p>
              </div>
            </details>
          </li>
        ))}
        {shown.length === 0 && <li className="py-4 text-white/60">No fund matches. Clear a filter or the search box.</li>}
      </ul>
      <dl className="mt-5 grid md:grid-cols-3 gap-3 text-sm">
        {(Object.keys(EV_LABEL) as Evidence[]).map((e) => (
          <div key={e} className="rounded border border-white/10 p-3">
            <dt className="mb-1"><Tag tone={EV_TONE[e]}>{EV_LABEL[e]}</Tag></dt>
            <dd className="text-white/70">{registry.evidence_levels[e]}</dd>
          </div>
        ))}
      </dl>
      <Honest>
        &ldquo;Major or well rated&rdquo; is my editorial choice: well-known US firms, the big UK and European early-stage funds, and a few deep-tech names. I did not use a ranking. &ldquo;Based&rdquo; is approximate. Getro-style or Consider-style means the page paths match that platform&apos;s pattern, not that I confirmed the vendor.
      </Honest>
    </Panel>
  );
}
