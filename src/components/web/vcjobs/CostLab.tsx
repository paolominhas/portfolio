"use client";

import { useId, useState } from "react";
import { OBSERVED } from "@/data/vc-jobs";
import { Chip, Honest, Panel } from "./ui";

function fmtTime(s: number) {
  if (s < 90) return `${Math.round(s)} s`;
  if (s < 5400) return `${Math.round(s / 60)} min`;
  return `${(s / 3600).toFixed(1)} h`;
}
const n0 = (n: number) => Math.round(n).toLocaleString("en-GB");

export default function CostLab() {
  const id = useId();
  const [companies, setCompanies] = useState(OBSERVED.a16z.companies);
  const [jobs, setJobs] = useState(OBSERVED.a16z.jobs);
  const [delay, setDelay] = useState(1);
  const [offPage, setOffPage] = useState(30); // % of companies whose job-system link is not on the board's company page
  const [noSystem, setNoSystem] = useState(20); // % of companies that need their own website read

  // Crawl every job page on the board: the sitemap, every company page, every job page.
  const crawlBoard = 1 + companies + jobs;
  // Company-first: sitemap, every company page, up to 3 job pages for those without a link, then the company's own system.
  const jobPages = Math.round((offPage / 100) * companies * 3);
  const boardHost = 1 + companies + jobPages;
  const elsewhere = Math.round(companies * (1 - noSystem / 100)) + Math.round(companies * (noSystem / 100) * 3);

  const preset = (c: number, j: number) => {
    setCompanies(c);
    setJobs(j);
  };

  return (
    <Panel title="What reading the board would cost" note="A board lists jobs that live in other systems. Reading every job page costs one request each, all to the same server. Reading the company list and then each company's own system costs far fewer requests to the board.">
      <div className="flex flex-wrap gap-2 mb-5" role="group" aria-label="Start from a board seen on 2026-11-20">
        <Chip pressed={companies === OBSERVED.a16z.companies && jobs === OBSERVED.a16z.jobs} onClick={() => preset(OBSERVED.a16z.companies, OBSERVED.a16z.jobs)}>
          a16z board: {n0(OBSERVED.a16z.companies)} companies, {n0(OBSERVED.a16z.jobs)} jobs
        </Chip>
        <Chip pressed={companies === 90 && jobs === 1200} onClick={() => preset(90, 1200)} title="Northzone shows 90 companies; the job count here is a made-up round number">
          A 90-company board (jobs: 1,200, my guess)
        </Chip>
      </div>
      <div className="grid md:grid-cols-2 gap-x-8 gap-y-4">
        {[
          { l: "Companies on the board", v: companies, set: setCompanies, min: 20, max: 2000, step: 10, u: "" },
          { l: "Jobs on the board", v: jobs, set: setJobs, min: 100, max: 40000, step: 100, u: "" },
          { l: "Seconds between requests to one server", v: delay, set: setDelay, min: 0.5, max: 5, step: 0.5, u: " s" },
          { l: "Companies with no system link on their board page", v: offPage, set: setOffPage, min: 0, max: 100, step: 5, u: "%" },
          { l: "Companies whose own website must be read", v: noSystem, set: setNoSystem, min: 0, max: 100, step: 5, u: "%" },
        ].map((s) => (
          <label key={s.l} className="block text-sm text-white/80">
            <span className="flex justify-between"><span>{s.l}</span><span className="font-mono text-yellow whitespace-nowrap pl-3">{typeof s.v === "number" && s.v >= 1000 ? n0(s.v) : s.v}{s.u}</span></span>
            <input type="range" min={s.min} max={s.max} step={s.step} value={s.v} onChange={(e) => s.set(Number(e.target.value))} className="mt-1 w-full accent-[#ffdd44]" />
          </label>
        ))}
      </div>

      <div className="mt-6 grid md:grid-cols-2 gap-4" aria-live="polite" id={`${id}-out`}>
        <div className="rounded border border-white/15 p-4">
          <p className="text-sm text-white/60">Read every job page on the board</p>
          <p className="font-mono text-2xl text-white">{n0(crawlBoard)} requests</p>
          <p className="text-sm text-white/70">to the board&apos;s server: {fmtTime(crawlBoard * delay)} at {delay} s each</p>
        </div>
        <div className="rounded border border-yellow/50 p-4">
          <p className="text-sm text-white/60">Company list, then each company&apos;s own system</p>
          <p className="font-mono text-2xl text-yellow">{n0(boardHost)} requests</p>
          <p className="text-sm text-white/70">to the board&apos;s server: {fmtTime(boardHost * delay)}, plus about {n0(elsewhere)} spread over the companies&apos; own hosts</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-white/80">
        About <span className="font-mono text-yellow">{(crawlBoard / boardHost).toFixed(1)}×</span> fewer requests to the board&apos;s server.
      </p>
      <Honest>
        Arithmetic on the numbers above, nothing measured. The two board sizes were read off front pages on {OBSERVED.on}; the two percentages are assumptions you can change. &ldquo;Up to 3 job pages&rdquo; matches the limit in <code className="font-mono">pipeline.py</code>. The second figure assumes one request per company system and three for a company website (home page, careers page, one more).
      </Honest>
    </Panel>
  );
}
