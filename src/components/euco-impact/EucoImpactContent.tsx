import Link from "next/link";
import {
  CONFOUNDERS, CONCERTS_LEDE, CONTENTS, INTRO, KPIS, METHOD_LEDE, METHOD_STEPS, MONEY_LEDE, MONEY_NOTES,
  PARTNERSHIP, PARTNERSHIP_LEDE, RIPPLE_LEDE, ROLES, ROLES_LEDE, SALES_LEDE,
} from "@/data/euco-impact/copy";
import { CANNOT_CLAIM } from "@/data/euco-impact/claims";
import ConcertList from "./ConcertList";
import ImpactMap from "./ImpactMap";
import Ledger from "./Ledger";
import SalesSection from "./SalesSection";
import Waterfall from "./Waterfall";
import { Note, Section } from "./ui";

/** The EUCO impact study. Layout only; the words live in src/data/euco-impact/copy.ts. */
export default function EucoImpactContent() {
  return (
    <div className="mx-auto max-w-[90rem] px-5 pb-24 pt-28 md:px-8 md:pt-36">
      <header className="in-enter max-w-[52rem]">
        <p className="in-label m-0">
          <Link href="/projects" className="hover:!text-[var(--ink)]">Projects</Link>, music and events
        </p>
        <h1 className="in-display mt-5 text-[length:var(--step-3)] md:text-[length:var(--step-4)]" style={{ lineHeight: 1 }}>
          What I did for EUCO&rsquo;s outreach, and what the numbers can and can&rsquo;t show
        </h1>
        {INTRO.map((t) => (
          <p key={t} className="in-prose mt-6">{t}</p>
        ))}
        <nav aria-label="On this page" className="mt-8">
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {CONTENTS.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className="in-chip">{label}</a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <div className="mt-14">
        <Section id="money" title="The season&rsquo;s money" lede={MONEY_LEDE}>
          <Waterfall />
          <div className="mt-8 flex flex-col gap-3">
            {MONEY_NOTES.map((t) => (
              <p key={t} className="m-0 max-w-[62ch] text-[0.98rem] leading-relaxed text-[var(--ink-2)]">{t}</p>
            ))}
          </div>
        </Section>

        <Section id="concerts" title="The concerts" lede={CONCERTS_LEDE}>
          <ConcertList />
        </Section>

        <Section id="sales" title="Sales, concert by concert" lede={SALES_LEDE}>
          <SalesSection />
        </Section>

        <Section id="partnership" title="The Italian partnership" lede={PARTNERSHIP_LEDE}>
          <div className="flex flex-col gap-4">
            {PARTNERSHIP.map((t) => (
              <p key={t} className="m-0 max-w-[62ch] text-[1.02rem] leading-relaxed text-[var(--ink-2)]">{t}</p>
            ))}
          </div>
          <Note>I use &ldquo;Italian Institute of Culture&rdquo; throughout, because that is the body involved. It is a cultural institute, not a consulate.</Note>
        </Section>

        <Section id="ripple" title="What it may have changed" lede={RIPPLE_LEDE}>
          <ImpactMap />
          <h3 className="m-0 mb-3 mt-10 text-[1.15rem] font-semibold">Other things that could explain a change</h3>
          <ul className="m-0 flex max-w-[62ch] list-none flex-col gap-2 p-0">
            {CONFOUNDERS.map((t) => (
              <li key={t} className="border-l-2 border-[var(--line)] pl-4 text-[0.98rem] leading-relaxed text-[var(--ink-2)]">{t}</li>
            ))}
          </ul>
        </Section>

        <Section id="ledger" title="Claims ledger" lede="Every claim on this page, with how well it is backed and what would back it better.">
          <Ledger />
        </Section>

        <Section id="limits" title="What I can&rsquo;t claim" lede="These are the claims an application might be tempted to make. I am not making them.">
          <ul className="m-0 list-none border-t border-[var(--line)] p-0">
            {CANNOT_CLAIM.map((c) => (
              <li key={c.statement} className="border-b border-[var(--line)] py-5">
                <p className="m-0 max-w-[62ch] text-[1.05rem] font-semibold leading-snug">{c.statement}</p>
                <p className="m-0 mt-2 max-w-[62ch] text-[0.98rem] leading-relaxed text-[var(--ink-2)]">{c.why}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="method" title="How the numbers are made" lede={METHOD_LEDE}>
          <ol className="m-0 max-w-[62ch] list-decimal pl-6 [&>li+li]:mt-2 text-[0.98rem] leading-relaxed text-[var(--ink-2)] marker:text-[var(--signal)]">
            {METHOD_STEPS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
          <h3 className="m-0 mb-3 mt-10 text-[1.15rem] font-semibold">What gets measured</h3>
          <dl className="m-0 border-t border-[var(--line)]">
            {KPIS.map(([k, v]) => (
              <div key={k} className="grid gap-x-6 border-b border-[var(--line)] py-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
                <dt className="font-semibold">{k}</dt>
                <dd className="m-0 text-[0.98rem] leading-relaxed text-[var(--ink-2)]">{v}</dd>
              </div>
            ))}
          </dl>
          <Note>The tool and its tests are in tools/euco-impact. Its tests use made-up payments, marked as such, with the expected answers worked out by hand.</Note>
        </Section>

        <Section id="roles" title="Where this applies" lede={ROLES_LEDE}>
          <dl className="m-0 border-t border-[var(--line)]">
            {ROLES.map(([k, v]) => (
              <div key={k} className="grid gap-x-6 border-b border-[var(--line)] py-4 sm:grid-cols-[14rem_minmax(0,1fr)]">
                <dt className="font-semibold">{k}</dt>
                <dd className="m-0 text-[0.98rem] leading-relaxed text-[var(--ink-2)]">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-8 max-w-[62ch] text-[1.02rem] leading-relaxed">
            If one of these is the job, I would like to talk:{" "}
            <a href="mailto:info@paolo.org.uk" className="underline decoration-[var(--signal)] decoration-2 underline-offset-4">info@paolo.org.uk</a>.
          </p>
        </Section>
      </div>
    </div>
  );
}
