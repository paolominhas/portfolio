"use client";

import { useId, useMemo, useState } from "react";
import { classifyLocation } from "@/lib/vc-jobs/geo";
import { gazetteer } from "@/data/vc-jobs";
import { Chip, Honest, Panel, Readout, Tag } from "./ui";

const EXAMPLES = [
  "London, UK", "London, ON", "Cambridge", "Cambridge, MA", "Paris, TX", "Remote - Europe", "Berlin & London",
  "San Francisco, CA / New York, NY / Remote", "Zürich, Switzerland", "Tbilisi, Georgia", "Birmingham, AL", "Kraków, Polska",
];

const REGION_NAME: Record<string, string> = { UK: "UK", US: "US", EU: "EU", EUROPE_OTHER: "Europe, not EU", OTHER: "Elsewhere" };

export default function GeoLab() {
  const id = useId();
  const [text, setText] = useState("Cambridge");
  const r = useMemo(() => classifyLocation(text, gazetteer), [text]);
  const nCities = Object.keys(gazetteer.cities).length + Object.keys(gazetteer.ambiguous_cities).length;
  const nCountries = Object.keys(gazetteer.countries).length;
  const names = r.countries.map((c) => gazetteer.countries[c]?.name ?? c);
  const tone = r.confidence === "high" ? "good" : r.confidence === "medium" ? "warn" : "bad";

  return (
    <Panel title="Which region is this job in?" note={`Job locations are free text. The scraper reads them with a hand-written list of ${nCountries} countries and ${nCities} cities, and says how sure it is. Try the names that exist in two places.`}>
      <label htmlFor={`${id}-in`} className="sr-only">Job location text</label>
      <input id={`${id}-in`} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" className="in-field !text-base !py-2" />
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Examples">
        {EXAMPLES.map((e) => (
          <Chip key={e} pressed={text === e} onClick={() => setText(e)}>{e}</Chip>
        ))}
      </div>
      <dl className="mt-5" aria-live="polite">
        <Readout label="Region" tone={r.regions.length ? "good" : "warn"}>
          {r.regions.length ? r.regions.map((x) => REGION_NAME[x]).join(" + ") : "not settled"}
          {r.remote && <span className="ml-2"><Tag tone="plain">remote</Tag></span>}
          {r.broad && <span className="ml-2"><Tag tone="plain">broad area</Tag></span>}
        </Readout>
        <Readout label="Countries">{names.length ? names.join(", ") : "none"}</Readout>
        <Readout label="Confidence" tone={tone}>
          {r.confidence}
          {r.ambiguous && " (a name that exists in more than one place)"}
          {r.confidence === "low" && r.unresolved.length > 0 && ` (not understood: ${r.unresolved.join(", ")})`}
        </Readout>
        <Readout label="What happens next">
          {r.confidence === "high"
            ? "Stored as is."
            : r.confidence === "medium"
              ? "Stored with the guess flagged; a structured country from the source would override it."
              : "Left unsettled. With the AI layer on, it is asked, and its answer is checked against the country list."}
        </Readout>
      </dl>
      <Honest>
        This is the TypeScript twin of <code className="font-mono">geo.py</code>. A test feeds both the same list of strings and demands identical answers. Defaults such as London meaning London, UK are flagged medium rather than hidden.
      </Honest>
    </Panel>
  );
}
