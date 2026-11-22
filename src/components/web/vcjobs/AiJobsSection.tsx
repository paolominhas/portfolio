"use client";

import { ArrowUpRight } from "lucide-react";
import { aiRegistry, fitRules } from "@/data/vc-jobs/ai";
import AiEmployers from "./AiEmployers";
import AiFitLab from "./AiFitLab";
import { Code, Honest, Panel, Tag } from "./ui";

const R = fitRules as any; // eslint-disable-line @typescript-eslint/no-explicit-any
const sgn = (n: number) => (n > 0 ? `+${n}` : `${n}`);

const RULES: { rule: string; points: string; why: string }[] = [
  { rule: "Role family (highest match)", points: R.families.map((f: { name: string; base: number }) => `${f.name} ${f.base}`).join(", "), why: "Research and ML roles score highest; a plain software role scores low unless the text brings maths, code and AI in." },
  { rule: "Early-career title", points: sgn(R.early.title_points), why: "Graduate, new grad, entry-level, junior. Residency or fellowship titles get " + sgn(R.early.programme_points) + "; internships " + sgn(R.early.intern_points) + " and a warning." },
  { rule: "Early-career wording in the text", points: sgn(R.early.desc_points), why: "“Recent graduates”, “0-2 years”, and similar, when the title is silent." },
  { rule: "Master's mentioned", points: sgn(R.degree.masters_points), why: "A bachelor's alone gets " + sgn(R.degree.bachelors_points) + "." },
  { rule: "Maths and physics words", points: `${sgn(R.maths_physics.first_points)}, then ${sgn(R.maths_physics.next_points)} each, max ${R.maths_physics.cap}`, why: "Physics, mathematics, statistics, numerical, optimisation, linear algebra and a few more." },
  { rule: "Code words", points: `${sgn(R.code.first_points)}, then ${sgn(R.code.next_points)} each, max ${R.code.cap}`, why: "Python, C++, PyTorch, JAX, CUDA, Rust and a few more." },
  { rule: "Years of experience asked for", points: R.years.tiers.map((t: { min: number; points: number }) => `${t.min}+ yrs ${t.points}`).join(", "), why: "Only counted near the word “experience”. Two years or less gets " + sgn(R.years.low_points) + "." },
  { rule: "PhD", points: `${R.phd.required_points} if required, ${R.phd.title_points} in the title, ${R.phd.mention_points} if only mentioned`, why: "A master's is the target, so a stated PhD requirement counts against the role." },
  { rule: "Seniority in the title", points: R.seniority.map((s: { name: string; points: number }) => `${s.name} ${s.points}`).join(", "), why: "Senior, staff, lead, principal, director and above." },
  { rule: "AI-focused employer", points: "0 to +10", why: "From the employer group: frontier labs, AI for science and AI safety get the most." },
  { rule: "Caps", points: `non-technical ${R.non_technical.cap}, no recognised family ${R.no_family_cap}`, why: "Recruiters, sales and the like never rate above a skip." },
];

const COMMANDS = `cd tools/vc-jobs
vcjobs ai employers --auto            # who has a board the scraper can read
vcjobs ai verify --save               # which board addresses really answer (network)
vcjobs ai run --from-funds            # fetch, score, and also score VC-portfolio titles
vcjobs ai search --min-score 45 --access open,check
vcjobs ai export --format csv --min-score 45 --out ai-jobs.csv
vcjobs ai score "Research Engineer" --file ad.txt --location "Zurich"   # offline`;

export default function AiJobsSection() {
  const R2 = aiRegistry;
  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-[1fr_1.2fr] gap-6 items-start">
        <Panel title="Who the score is for" note="One reader: a graduate who codes, has a physics or maths master's, and holds UK and EU citizenship, so any job in the UK or the EU needs no visa.">
          <ul className="space-y-2 text-sm text-white/80">
            <li><strong className="text-white">Rewards</strong> graduate and early-career roles, research and ML engineering, AI for science, performance and GPU work, AI safety, plus maths, physics and code in the text.</li>
            <li><strong className="text-white">Penalises</strong> senior titles, a stated PhD requirement, five or more years asked for, and non-technical roles.</li>
            <li><strong className="text-white">Reports separately</strong> whether the job needs a visa. It never changes the score, so you can filter on it yourself.</li>
            <li><strong className="text-white">Worldwide.</strong> The employers span the UK, the EU, North America, Israel and Asia; a role outside the UK and EU is marked as needing sponsorship.</li>
          </ul>
        </Panel>
        <Panel title="Three kinds of source" note="Each is handled differently, and the page says which is which.">
          <ul className="space-y-3 text-sm text-white/80">
            <li><Tag tone="good">scraped</Tag> <span className="ml-1">Employers on one of the eight hiring systems: the scraper fetches every open role, reads up to 4,000 characters of each description, and scores it.</span></li>
            <li><Tag tone="warn">manual watch</Tag> <span className="ml-1">Google, Meta, Microsoft, Apple, Amazon, NVIDIA and others run their own sites or Workday, which needs a POST request the scraper does not make. They are listed with a link to open.</span></li>
            <li><Tag>browse</Tag> <span className="ml-1">{R2.resources.length} aggregators and physics job boards. Their terms generally forbid automated reading, so they are links, not a scrape.</span></li>
          </ul>
        </Panel>
      </div>

      <AiFitLab />

      <Panel title="The points table" note="Every rule, in the order it is applied. The numbers are in data/fit_rules.json and the page reads that same file.">
        <div className="overflow-x-auto rounded-md border border-white/15">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">The scoring rules and their points</caption>
            <thead className="bg-white/[0.06] text-white/70"><tr><th scope="col" className="p-3">Rule</th><th scope="col" className="p-3">Points</th><th scope="col" className="p-3">Why</th></tr></thead>
            <tbody>
              {RULES.map((r) => (
                <tr key={r.rule} className="border-t border-white/10 align-top">
                  <th scope="row" className="p-3 text-white font-semibold min-w-[11rem]">{r.rule}</th>
                  <td className="p-3 font-mono text-[12px] text-white/80 min-w-[12rem]">{r.points}</td>
                  <td className="p-3 text-white/70 min-w-[16rem]">{r.why}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-white/60">Bands: strong from {R.bands.strong}, good from {R.bands.good}, stretch from {R.bands.stretch}, below that a skip.</p>
      </Panel>

      <AiEmployers />

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <Panel title={`${R2.programmes.length} entry routes`} note="Residencies, fellowships and new-grad programmes are how many people with a physics or maths background get into AI research. Dates change every year, so each links to the page to check.">
          <ul className="divide-y divide-white/10 border-y border-white/10">
            {R2.programmes.map((p) => (
              <li key={p.id} className="py-3 text-sm">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <a className="in-link font-semibold inline-flex items-center gap-1" href={p.url} target="_blank" rel="noopener noreferrer">{p.name}<ArrowUpRight size={13} aria-hidden /></a>
                  <Tag tone={p.evidence === "seen" ? "good" : "plain"}>{p.evidence === "seen" ? "seen in search" : "from my knowledge"}</Tag>
                  <Tag>{p.kind}</Tag>
                </p>
                <p className="text-white/70 mt-1">{p.who}</p>
                <p className="text-white/50 text-xs font-mono mt-1">{p.where} · {p.window}</p>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Places to browse yourself" note="Not scraped. Open them, save a search, and let their email alerts do the watching.">
          <ul className="space-y-3 text-sm">
            {R2.resources.map((r) => (
              <li key={r.url}>
                <a className="in-link font-semibold inline-flex items-center gap-1" href={r.url} target="_blank" rel="noopener noreferrer">{r.name}<ArrowUpRight size={13} aria-hidden /></a>
                <p className="text-white/65">{r.note}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div>
        <h3 className="text-lg font-bold text-white mb-2">Run it</h3>
        <p className="text-sm text-white/70 mb-3 max-w-[64ch]">Nothing here has been run against the live boards. <code className="font-mono text-[0.85em] text-white/90">vcjobs ai verify</code> is the first step: it tests every listed board address on your machine and records which ones answer.</p>
        <Code>{COMMANDS}</Code>
        <Honest>
          The offline tests cover the points table, the registry&apos;s labels (nothing may claim &ldquo;seen&rdquo; unless it was), a full fetch-score-store run on an invented board, and the TypeScript twin. They cannot tell you whether a live board still answers in the shape the parser expects.
        </Honest>
      </div>
    </div>
  );
}
