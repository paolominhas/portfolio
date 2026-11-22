"use client";

import { useId, useMemo, useState } from "react";
import { parseRobots, robotsAllowed, robotsCrawlDelay } from "@/lib/vc-jobs/robots";
import { Chip, Honest, Panel, Tag } from "./ui";

const PRESETS: { label: string; text: string; paths: string }[] = [
  {
    label: "A typical board",
    text: "User-agent: *\nDisallow: /admin\nDisallow: /search\nAllow: /search/public\nCrawl-delay: 2\nSitemap: https://jobs.example.com/sitemap.xml",
    paths: "/companies/acme\n/companies/acme/jobs/12-engineer\n/admin/users\n/search?q=data\n/search/public/roles",
  },
  {
    label: "Longest rule wins",
    text: "User-agent: *\nDisallow: /companies/\nAllow: /companies/acme/jobs/",
    paths: "/companies/other\n/companies/acme\n/companies/acme/jobs/7",
  },
  {
    label: "Wildcards",
    text: "User-agent: *\nDisallow: /*.json$\nDisallow: /tmp*/\nAllow: /tmp-ok/",
    paths: "/data.json\n/data.json?x=1\n/data.jsonl\n/tmp1/a\n/tmp-ok/a",
  },
  { label: "Closed to us only", text: "User-agent: vcjobs\nDisallow: /\n\nUser-agent: *\nDisallow:", paths: "/companies/acme\n/" },
];

export default function RobotsLab() {
  const id = useId();
  const [i, setI] = useState(0);
  const [text, setText] = useState(PRESETS[0].text);
  const [paths, setPaths] = useState(PRESETS[0].paths);
  const [agent, setAgent] = useState("vcjobs/0.1");
  const r = useMemo(() => parseRobots(text), [text]);
  const rows = paths
    .split("\n")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => ({ p, ok: robotsAllowed(r, agent, "https://jobs.example.com" + (p.startsWith("/") ? p : "/" + p)) }));
  const delay = robotsCrawlDelay(r, agent);

  return (
    <Panel title="Would the scraper be allowed?" note="Before every request the scraper reads the host's robots.txt and applies RFC 9309: the longest matching rule wins, Allow beats Disallow when they tie, and * and $ work as wildcards. Edit the file or pick an example.">
      <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Examples">
        {PRESETS.map((p, k) => (
          <Chip key={p.label} pressed={i === k && text === p.text} onClick={() => { setI(k); setText(p.text); setPaths(p.paths); }}>{p.label}</Chip>
        ))}
      </div>
      <div className="grid md:grid-cols-2 gap-5">
        <div>
          <label htmlFor={`${id}-r`} className="block text-sm text-white/70 mb-1">robots.txt</label>
          <textarea id={`${id}-r`} value={text} onChange={(e) => setText(e.target.value)} rows={8} spellCheck={false} className="w-full rounded border border-white/25 bg-black/30 p-3 font-mono text-[13px] text-white" />
          <label htmlFor={`${id}-a`} className="block text-sm text-white/70 mt-3 mb-1">Our user agent</label>
          <input id={`${id}-a`} value={agent} onChange={(e) => setAgent(e.target.value)} className="in-field !text-base !py-1.5 font-mono" spellCheck={false} />
        </div>
        <div>
          <label htmlFor={`${id}-p`} className="block text-sm text-white/70 mb-1">Paths to try, one per line</label>
          <textarea id={`${id}-p`} value={paths} onChange={(e) => setPaths(e.target.value)} rows={5} spellCheck={false} className="w-full rounded border border-white/25 bg-black/30 p-3 font-mono text-[13px] text-white" />
          <ul className="mt-3 space-y-1" aria-live="polite">
            {rows.map((x) => (
              <li key={x.p} className="flex items-center gap-3 text-sm">
                <Tag tone={x.ok ? "good" : "bad"}>{x.ok ? "allowed" : "refused"}</Tag>
                <span className="font-mono text-[13px] text-white/85 break-all">{x.p}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-white/70">Crawl-delay for this agent: <span className="font-mono text-white">{delay === null ? "none given" : `${delay} s`}</span> {delay !== null && "(the scraper waits at least this long, or its own delay if that is longer)"}</p>
        </div>
      </div>
      <Honest>
        The scraper also treats a missing robots.txt (any 4xx) as &ldquo;no rules&rdquo; and a server error as &ldquo;closed for now&rdquo;, as the standard says. It never turns this check off; there is no setting for it. This page runs the TypeScript twin of <code className="font-mono">robots.py</code>, tested against the same cases.
      </Honest>
    </Panel>
  );
}
