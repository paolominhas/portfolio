import "@/app/legal.css";
import { LAST_UPDATED } from "@/data/legal";
import Contents from "./Contents";

/**
 * LEGAL PAGE: the shared frame of /privacy, /terms and /partitura.
 *
 * A heading and opening statement, then a contents list beside one reading
 * column. The list is sticky on wide screens and an ordinary list on phones.
 * `edge` is an optional decoration laid over the whole page (Partitura's vine).
 */

export interface LegalSection {
  id: string;
  title: string;
  body: React.ReactNode;
}

const updated = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(LAST_UPDATED));

export default function LegalPage({ title, intro, figure, sections, edge }: { title: string; intro: React.ReactNode; figure?: React.ReactNode; sections: LegalSection[]; edge?: React.ReactNode }) {
  return (
    <div className={`lg-page relative ${edge ? "lg-has-edge" : ""}`}>
      {edge}
      <div className="lg-frame mx-auto max-w-[90rem] px-5 pb-28 pt-28 md:px-8 md:pt-36">
        <header className="in-enter">
          <h1 className="in-display text-[length:var(--step-5)]">{title}</h1>
          <div className="lg-intro mt-8">{intro}</div>
          <p className="in-label mt-6">
            Last updated <time dateTime={LAST_UPDATED}>{updated}</time>
          </p>
        </header>

        {figure}

        <div className="mt-16 grid gap-x-12 gap-y-14 md:mt-20 lg:grid-cols-12">
          <Contents items={sections.map(({ id, title: name }) => ({ id, name }))} />
          <div className="lg-prose lg:col-span-8 lg:col-start-5">
            {sections.map((s) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`}>
                <h2 id={`${s.id}-title`}>{s.title}</h2>
                {s.body}
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** A ruled readout: short label on the left, plain answer on the right. */
export function Facts({ rows }: { rows: [label: string, value: React.ReactNode][] }) {
  return (
    <dl className="lg-facts">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
