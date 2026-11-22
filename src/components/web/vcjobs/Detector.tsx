"use client";

import { useId, useMemo, useState } from "react";
import { apiUrl, detectAts } from "@/lib/vc-jobs/ats";
import { PLATFORMS } from "@/data/vc-jobs";
import { Chip, Honest, Readout, Tag } from "./ui";

/** Addresses that came back from searches on 2026-11-20 (the careers pages of four funds), plus one that is not an ATS. */
const EXAMPLES: { label: string; url: string }[] = [
  { label: "EQT, Greenhouse (EU)", url: "https://job-boards.eu.greenhouse.io/eqtpartners/jobs/4907085101" },
  { label: "Balderton, Workable", url: "https://apply.workable.com/baldertoncapital/" },
  { label: "Creandum, Recruitee", url: "https://creandum.recruitee.com/o/marketing-lead" },
  { label: "Atomico, Greenhouse", url: "https://job-boards.greenhouse.io/atomico/jobs/8413069002" },
  { label: "A plain careers page", url: "https://example.com/careers" },
];

export default function Detector() {
  const id = useId();
  const [url, setUrl] = useState(EXAMPLES[0].url);
  const d = useMemo(() => detectAts(url), [url]);
  const name = d ? PLATFORMS.find((p) => p.id === d.platform)?.name ?? d.platform : null;
  const call = d ? apiUrl(d) : "";

  return (
    <section aria-labelledby={`${id}-h`} className="rounded-md border border-yellow/40 bg-white/[0.05] p-5 md:p-7">
      <h2 id={`${id}-h`} className="text-xl font-bold text-white mb-1">
        Paste a careers link
      </h2>
      <p className="text-sm text-white/65 mb-4 max-w-[62ch]">
        This is the first thing the scraper does with every company: work out which hiring system holds its jobs. It runs here in your browser, with the same rules as the Python code.
      </p>
      <label htmlFor={`${id}-in`} className="sr-only">
        Careers page or job address
      </label>
      <input
        id={`${id}-in`}
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        spellCheck={false}
        autoComplete="off"
        placeholder="https://jobs.lever.co/your-company"
        className="in-field !text-base font-mono !py-2"
      />
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Examples">
        {EXAMPLES.map((e) => (
          <Chip key={e.url} pressed={url === e.url} onClick={() => setUrl(e.url)}>
            {e.label}
          </Chip>
        ))}
      </div>
      <dl className="mt-5" aria-live="polite">
        {d ? (
          <>
            <Readout label="System" tone="good">
              {name}
              {d.region === "eu" && <span className="ml-2 align-middle"><Tag tone="warn">EU hosting</Tag></span>}
            </Readout>
            <Readout label="Company id">{d.token}</Readout>
            <Readout label="Request it sends">GET https://{call.replace(/^https:\/\//, "")}</Readout>
          </>
        ) : (
          <>
            <Readout label="System" tone="warn">
              none recognised
            </Readout>
            <Readout label="Next">
              The scraper would open the page, look for a link to a hiring system and for schema.org job data, and only then (if you switched it on) ask the AI layer.
            </Readout>
          </>
        )}
      </dl>
      <Honest>
        The addresses in the chips were returned by web searches on 2026-11-20. The request line is what the adapter would send; it was not sent from here.
      </Honest>
    </section>
  );
}
