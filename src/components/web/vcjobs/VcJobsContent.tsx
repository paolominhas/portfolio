"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import CaseStudyFrame from "@/components/case-study/CaseStudyFrame";
import Section from "@/components/case-study/Section";
import HeroText from "@/components/web/HeroText";
import { LADDER, OBSERVED, PLATFORMS, SOURCES, STAGES, registry } from "@/data/vc-jobs";
import Detector from "./Detector";
import CostLab from "./CostLab";
import GeoLab from "./GeoLab";
import FundExplorer from "./FundExplorer";
import RobotsLab from "./RobotsLab";
import GuardLab from "./GuardLab";
import AiJobsSection from "./AiJobsSection";
import { aiRegistry } from "@/data/vc-jobs/ai";
import { Code, Honest, Panel, Tag } from "./ui";

const NAV: [string, string][] = [
  ["problem", "The problem"],
  ["systems", "Hiring systems"],
  ["route", "The route"],
  ["places", "Places"],
  ["funds", "Funds"],
  ["ai-jobs", "AI jobs for me"],
  ["manners", "Manners"],
  ["ai", "Model layer"],
  ["status", "What is checked"],
];

const CHECKS: { part: string; checked: string; notChecked: string; tone: "good" | "warn" }[] = [
  { part: "Eight job-system parsers", checked: "Against invented responses that follow each vendor's documented shape, including broken and odd input.", notChecked: "Any live response. A vendor can change a field and the tests will not notice.", tone: "warn" },
  { part: "Board reader and company-first route", checked: "End to end on an invented board with a sitemap, four companies and four different ways of finding the jobs.", notChecked: "Any real board's markup or sitemap. The Getro-style and Consider-style URL shapes are the least certain part.", tone: "warn" },
  { part: "Location rules", checked: "A list of tricky strings, and the same answers from the Python and the TypeScript versions.", notChecked: "Real job data at volume. Expect odd strings the lists do not know.", tone: "good" },
  { part: "robots.txt handling", checked: "RFC 9309 cases (longest match, ties, wildcards, status codes) and the same cases in TypeScript.", notChecked: "Real robots.txt files from the boards.", tone: "good" },
  { part: "Politeness", checked: "Delay per host, Retry-After, Crawl-delay, caching, size limit, with a fake clock.", notChecked: "Behaviour under a real rate limiter.", tone: "good" },
  { part: "AI-jobs fit score", checked: "Expected scores worked out by hand in the unit tests, plus the same 38 invented ads in Python and TypeScript, which must agree on every point.", notChecked: "Whether the weights suit real postings. They are my judgement, not fitted to data; change data/fit_rules.json if they mislead you.", tone: "warn" },
  { part: "AI employer registry", checked: "Structure, unique ids, every board address recognised by the detector, and that only the eleven employers whose address appeared in a search are marked “seen”.", notChecked: "That any board answers, that a guessed token is right, or that a company still hires. No link was opened.", tone: "warn" },
  { part: "Model layer", checked: "With a scripted stand-in: output checking, call budget, caching, and a page that tries to give it orders.", notChecked: "The live API, or how often a real model gets something wrong.", tone: "warn" },
];

const QUICKSTART = `cd tools/vc-jobs
pip install -e ".[dev]"
pytest                               # offline

vcjobs doctor --live                 # can this machine reach them?
vcjobs probe northzone               # what does a board look like?
vcjobs run --fund northzone --max-companies 5 --own
vcjobs search --region UK --early-career
vcjobs export --format csv --region UK,EU --out uk-eu-jobs.csv`;

export default function VcJobsContent() {
  const [stage, setStage] = useState(STAGES[0].id);
  const st = STAGES.find((s) => s.id === stage) ?? STAGES[0];
  const perCompany = (OBSERVED.a16z.jobs / OBSERVED.a16z.companies).toFixed(1);

  return (
    <CaseStudyFrame>
      <header>
        <p className="in-label mb-4 !text-yellow">Software project: a Python scraper and this page</p>
        <HeroText as="h1" text="Where VC-backed companies post their jobs." className="text-5xl md:text-7xl font-black tracking-tight text-white mb-6" />
        <p className="text-xl text-white/80 max-w-3xl leading-relaxed mb-8">
          A scraper that starts from the job boards of venture-capital funds, finds the hiring system each portfolio company really uses, and lists the open roles in the UK, the US and the EU.
        </p>
        <dl className="grid sm:grid-cols-3 gap-4 mb-10 text-sm">
          <div><dt className="text-xs text-white/55 mb-1">Built with</dt><dd className="text-white/80">Python 3.10+, httpx and SQLite. TypeScript for this page.</dd></div>
          <div><dt className="text-xs text-white/55 mb-1">Coverage</dt><dd className="text-white/80">{registry.funds.length} funds, {PLATFORMS.length} hiring systems, UK, US and EU; plus {aiRegistry.employers.length} AI employers worldwide</dd></div>
          <div><dt className="text-xs text-white/55 mb-1">Status</dt><dd className="text-white/80">Tested on invented data. Not yet run against the live sites (see the last section).</dd></div>
        </dl>
        <Detector />
      </header>

      <nav aria-label="On this page" className="sticky top-16 z-20 -mx-6 md:-mx-10 px-6 md:px-10 py-3 mt-10 bg-navy/90 backdrop-blur border-y border-white/10 overflow-x-auto">
        <ul className="flex gap-5 text-sm whitespace-nowrap">
          {NAV.map(([id, label]) => (
            <li key={id}><a href={`#${id}`} className="text-white/70 hover:text-yellow transition-colors">{label}</a></li>
          ))}
        </ul>
      </nav>

      <Section id="problem" eyebrow="The problem" title="A job board is an index, not a source" intro={`On ${OBSERVED.on} the a16z board showed ${OBSERVED.a16z.companies.toLocaleString("en-GB")} companies and ${OBSERVED.a16z.jobs.toLocaleString("en-GB")} jobs, and the Index Ventures pages ${OBSERVED.index.jobs.toLocaleString("en-GB")}. That is about ${perCompany} jobs a company (${OBSERVED.a16z.jobs.toLocaleString("en-GB")} ÷ ${OBSERVED.a16z.companies}). Those jobs are copies of what each company keeps in its own hiring system, so the scraper reads the board once to learn who is on it, then goes to the source.`}>
        <div className="grid lg:grid-cols-[1fr_1.1fr] gap-6 items-start">
          <Panel title="Where a company's jobs really live" note="Five places to look, cheapest and most reliable first. The scraper stops at the first one that works.">
            <ol className="space-y-3">
              {LADDER.map((r, i) => (
                <li key={r.id} className="grid grid-cols-[1.5rem_1fr] gap-3">
                  <span className="font-mono text-sm text-yellow pt-0.5">{i + 1}</span>
                  <div>
                    <p className="font-semibold text-white">{r.title}</p>
                    <p className="text-sm text-white/70">{r.why}</p>
                    <p className="text-xs font-mono text-white/50 mt-1">Extra requests: {r.cost}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Panel>
          <CostLab />
        </div>
      </Section>

      <Section id="systems" eyebrow="Hiring systems" title="Eight systems that publish their jobs to anyone" intro="Most venture-backed companies use one of a handful of applicant-tracking systems, and each of these eight offers a public, keyless page or feed for exactly this purpose: a careers widget. The scraper has one small parser per system.">
        <div className="overflow-x-auto rounded-md border border-white/15">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">The eight systems, the request the scraper sends, and how each pages its results</caption>
            <thead className="bg-white/[0.06] text-white/70">
              <tr><th scope="col" className="p-3 font-semibold">System</th><th scope="col" className="p-3 font-semibold">Request</th><th scope="col" className="p-3 font-semibold">Paging</th><th scope="col" className="p-3 font-semibold">Worth knowing</th></tr>
            </thead>
            <tbody>
              {PLATFORMS.map((p) => (
                <tr key={p.id} className="border-t border-white/10 align-top">
                  <th scope="row" className="p-3 font-semibold text-white whitespace-nowrap">{p.name}</th>
                  <td className="p-3 font-mono text-[12px] text-white/80 break-all min-w-[22rem]">{p.request}{p.eu && <><br /><span className="text-white/50">EU: {p.eu}</span></>}</td>
                  <td className="p-3 text-white/70 whitespace-nowrap">{p.paging}</td>
                  <td className="p-3 text-white/70 min-w-[14rem]">{p.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Honest>
          The shapes follow what the vendors publish, as far as I know it. I could not call any of them from the environment I built this in, so the parsers are proven only against invented responses. Run <code className="font-mono text-[0.85em] text-white/90">vcjobs doctor --live</code> on your own machine first.
        </Honest>
      </Section>

      <Section id="route" eyebrow="The route" title="From a fund to a list of jobs" intro="Seven stages. Each one takes plain data and returns plain data, so each can be tested alone and any of them can fail without taking the run down with it.">
        <div className="grid md:grid-cols-[17rem_1fr] gap-6">
          <ol className="flex md:flex-col gap-2 overflow-x-auto md:overflow-visible pb-2" aria-label="Stages">
            {STAGES.map((s, i) => (
              <li key={s.id} className="shrink-0">
                <button
                  type="button"
                  aria-current={s.id === stage ? "step" : undefined}
                  onClick={() => setStage(s.id)}
                  className={`w-full text-left rounded border px-3 py-2 text-sm transition-colors ${s.id === stage ? "border-yellow bg-yellow/10 text-white" : "border-white/20 text-white/75 hover:border-white/50"}`}
                >
                  <span className="font-mono text-yellow mr-2">{i + 1}</span>{s.title}
                </button>
              </li>
            ))}
          </ol>
          <Panel>
            <h3 className="text-xl font-bold text-white mb-3">{st.title}</h3>
            <dl>
              <div className="grid sm:grid-cols-[7rem_1fr] gap-x-4 py-2 border-b border-white/10"><dt className="text-sm text-white/55">Takes</dt><dd className="text-white/85">{st.takes}</dd></div>
              <div className="grid sm:grid-cols-[7rem_1fr] gap-x-4 py-2 border-b border-white/10"><dt className="text-sm text-white/55">Gives</dt><dd className="text-white/85">{st.gives}</dd></div>
              <div className="grid sm:grid-cols-[7rem_1fr] gap-x-4 py-2 border-b border-white/10"><dt className="text-sm text-white/55">If it goes wrong</dt><dd className="text-white/85">{st.fails}</dd></div>
              <div className="grid sm:grid-cols-[7rem_1fr] gap-x-4 py-2"><dt className="text-sm text-white/55">Code</dt><dd className="font-mono text-[13px] text-white/85">tools/vc-jobs/vcjobs/{st.module}</dd></div>
            </dl>
          </Panel>
        </div>
      </Section>

      <Section id="places" eyebrow="Places" title="UK, US or EU? It depends on the comma" intro="A job's location is free text, and the same name can be in two countries. The scraper takes a structured country from the hiring system when there is one, and reads the text only when there is not.">
        <GeoLab />
      </Section>

      <Section id="funds" eyebrow="Funds" title="Which boards, and what I know about each" intro="Fifty-odd funds, each marked with what I actually saw. Eleven have a board address that came back from a search, fourteen are named on a third-party list, and the rest are well-known names to probe.">
        <FundExplorer />
      </Section>

      <Section id="ai-jobs" eyebrow="AI jobs for me" title="Jobs in AI for someone who codes and has a physics or maths master's" intro={`A second job list, scored for one reader and not limited to the UK. It covers ${aiRegistry.employers.length} AI employers in ${Object.keys(aiRegistry.categories).length} groups, from frontier labs and AI-for-science companies to chip makers, autonomy and defence AI, safety groups, quant firms that use ML, and public research institutes, plus ${aiRegistry.programmes.length} residencies, fellowships and new-grad programmes.`}>
        <AiJobsSection />
      </Section>

      <Section id="manners" eyebrow="Manners" title="A scraper that asks first" intro="Public pages are not a licence to hammer a server. The scraper checks robots.txt before every request, introduces itself with a contact address, and waits between requests to the same host.">
        <div className="grid lg:grid-cols-[1.6fr_1fr] gap-6 items-start">
          <RobotsLab />
          <Panel title="The rules it follows">
            <ul className="space-y-3 text-sm text-white/80">
              <li><strong className="text-white">Identifies itself.</strong> Every request carries a user agent with a name, a link to this page and a contact address.</li>
              <li><strong className="text-white">One request a second per host</strong>, or the host&apos;s Crawl-delay if that is longer. Different hosts run side by side.</li>
              <li><strong className="text-white">Backs off.</strong> 429 and 5xx answers are retried with growing waits and the server&apos;s Retry-After.</li>
              <li><strong className="text-white">Remembers.</strong> Pages are cached, and stale ones are re-asked with ETag, so unchanged pages cost almost nothing.</li>
              <li><strong className="text-white">Public pages only.</strong> No logins, and none of the boards&apos; private search APIs.</li>
              <li><strong className="text-white">No personal data.</strong> Recruiter names and emails are never stored.</li>
            </ul>
          </Panel>
        </div>
        <Honest>
          Following robots.txt is not the same as having permission. A board&apos;s terms of use can forbid automated access even to pages robots.txt allows. In <em>hiQ v. LinkedIn</em> a US appeals court held that reading public pages was not unauthorised access under the computer-misuse statute, yet the case ended with a finding that hiQ had broken LinkedIn&apos;s user agreement. Read each board&apos;s terms, and prefer the hiring systems&apos; own public feeds, which this scraper does. I am not a lawyer, and this is not legal advice.
        </Honest>
      </Section>

      <Section id="ai" eyebrow="The model layer" title="A model for the awkward cases, on a short lead" intro="Rules do most of the work. A language model is used for two jobs the rules cannot do well: settling a place name the rules left open, and reading a careers page that has no structure at all. Both are off by default.">
        <GuardLab />
      </Section>

      <Section id="status" eyebrow="What is checked" title="What I tested, and what I could not">
        <div className="overflow-x-auto rounded-md border border-white/15 mb-8">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">For each part of the scraper: what the tests cover and what they do not</caption>
            <thead className="bg-white/[0.06] text-white/70"><tr><th scope="col" className="p-3">Part</th><th scope="col" className="p-3">Checked</th><th scope="col" className="p-3">Not checked</th></tr></thead>
            <tbody>
              {CHECKS.map((c) => (
                <tr key={c.part} className="border-t border-white/10 align-top">
                  <th scope="row" className="p-3 text-white font-semibold min-w-[11rem]"><span className="mr-2"><Tag tone={c.tone}>{c.tone === "good" ? "solid" : "partial"}</Tag></span><br className="sm:hidden" />{c.part}</th>
                  <td className="p-3 text-white/75 min-w-[16rem]">{c.checked}</td>
                  <td className="p-3 text-white/75 min-w-[16rem]">{c.notChecked}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6">
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-white mb-2">Run it yourself</h3>
            <p className="text-sm text-white/70 mb-3 max-w-[60ch]">The tests run offline once installed. The commands after them first check that your machine can reach the vendors, then crawl a handful of companies, not a whole board.</p>
            <Code>{QUICKSTART}</Code>
          </div>
          <div>
            <h3 className="text-lg font-bold text-white mb-2">Sources</h3>
            <ul className="space-y-2 text-sm">
              {SOURCES.map((s) => (
                <li key={s.href}><a className="in-link inline-flex items-start gap-1" href={s.href} target="_blank" rel="noopener noreferrer">{s.label}<ArrowUpRight size={13} className="mt-1 shrink-0" aria-hidden /></a></li>
              ))}
            </ul>
            <p className="text-xs text-white/50 mt-3">Board addresses and counts: web searches and front pages read on {registry.verified_on}. The vendor links were not opened while building this page.</p>
          </div>
        </div>
      </Section>
    </CaseStudyFrame>
  );
}
