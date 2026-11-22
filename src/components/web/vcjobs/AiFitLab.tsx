"use client";

import { useId, useMemo, useState } from "react";
import { classifyLocation } from "@/lib/vc-jobs/geo";
import { AI_CATEGORIES, SAMPLE_ADS, aiRegistry, fit } from "@/data/vc-jobs/ai";
import { gazetteer } from "@/data/vc-jobs";
import { Chip, Honest, Panel, Readout, Tag } from "./ui";

const BAND_TONE = { strong: "good", good: "good", stretch: "warn", skip: "bad" } as const;
const BAND_TEXT = { strong: "Strong fit", good: "Good fit", stretch: "Stretch", skip: "Skip" } as const;
const ACCESS_TEXT = { open: "No visa needed", check: "Check the rules", sponsorship: "Needs sponsorship" } as const;
const ACCESS_TONE = { open: "good", check: "warn", sponsorship: "bad" } as const;

export default function AiFitLab() {
  const id = useId();
  const [ad, setAd] = useState(SAMPLE_ADS[0].id);
  const first = SAMPLE_ADS[0];
  const [title, setTitle] = useState(first.title);
  const [location, setLocation] = useState(first.location);
  const [category, setCategory] = useState(first.category);
  const [description, setDescription] = useState(first.description);

  const load = (a: (typeof SAMPLE_ADS)[number]) => {
    setAd(a.id); setTitle(a.title); setLocation(a.location); setCategory(a.category); setDescription(a.description);
  };
  const edit = <T,>(set: (v: T) => void) => (v: T) => { set(v); setAd(""); };

  const weight = aiRegistry.categories[category]?.ai_weight ?? 0;
  const r = useMemo(() => fit.scoreJob(title, description, "", weight), [title, description, weight]);
  const geo = useMemo(() => classifyLocation(location, gazetteer), [location]);
  const [access, accessNote] = useMemo(() => fit.accessFor(geo.regions, geo.countries, geo.remote), [geo]);

  return (
    <Panel
      title="Score a job ad"
      note="Paste any posting. The same points table the scraper uses adds up the score, and every point is listed, so you can see why a role rates as it does and disagree with it."
    >
      <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Example ads">
        {SAMPLE_ADS.map((a) => (
          <Chip key={a.id} pressed={ad === a.id} onClick={() => load(a)}>{a.label}</Chip>
        ))}
      </div>
      <div className="grid lg:grid-cols-[1.15fr_1fr] gap-6 items-start">
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${id}-t`} className="block text-xs text-white/55 mb-1">Job title</label>
              <input id={`${id}-t`} value={title} onChange={(e) => edit(setTitle)(e.target.value)} className="in-field !text-base !py-2" autoComplete="off" spellCheck={false} />
            </div>
            <div>
              <label htmlFor={`${id}-l`} className="block text-xs text-white/55 mb-1">Location</label>
              <input id={`${id}-l`} value={location} onChange={(e) => edit(setLocation)(e.target.value)} className="in-field !text-base !py-2" autoComplete="off" spellCheck={false} />
            </div>
          </div>
          <div>
            <label htmlFor={`${id}-c`} className="block text-xs text-white/55 mb-1">Kind of employer</label>
            <select id={`${id}-c`} value={category} onChange={(e) => edit(setCategory)(e.target.value)} className="in-field !text-base !py-2">
              {AI_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.label} (+{c.ai_weight})</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-d`} className="block text-xs text-white/55 mb-1">Description (paste the requirements)</label>
            <textarea id={`${id}-d`} value={description} onChange={(e) => edit(setDescription)(e.target.value)} rows={7} className="in-field !text-base !py-2 resize-y" spellCheck={false} />
          </div>
        </div>
        <div aria-live="polite">
          <div className="flex items-end gap-4 mb-3">
            <p className="font-mono text-6xl font-black leading-none text-white">{r.score}<span className="text-2xl text-white/40">/100</span></p>
            <Tag tone={BAND_TONE[r.band]}>{BAND_TEXT[r.band]}</Tag>
          </div>
          <div className="h-2 rounded bg-white/10 mb-4" aria-hidden>
            <div className="h-2 rounded bg-yellow transition-[width] duration-300" style={{ width: `${r.score}%` }} />
          </div>
          <dl className="mb-4">
            <Readout label="Role family">{r.family}</Readout>
            <Readout label="Visa" tone={ACCESS_TONE[access]}>{ACCESS_TEXT[access]}<br /><span className="text-white/55 font-sans text-xs break-normal">{accessNote}</span></Readout>
          </dl>
          <p className="text-xs text-white/55 mb-1">Where the points came from</p>
          <ul className="font-mono text-[13px] space-y-1">
            {r.signals.length === 0 && <li className="text-white/60">No rule matched.</li>}
            {r.signals.map((s) => (
              <li key={s} className={s.startsWith("+") ? "text-[#7be0b0]" : s.startsWith("-") ? "text-[#ff9a8a]" : "text-white/60"}>{s}</li>
            ))}
          </ul>
          {r.flags.length > 0 && (
            <p className="mt-3 text-sm text-white/70"><span className="text-yellow">Watch for:</span> {r.flags.join("; ")}.</p>
          )}
        </div>
      </div>
      <Honest>
        This is the TypeScript twin of <code>aijobs/fit.py</code>; a test feeds both the same 38 ads and demands identical scores and identical lists of points. The example ads are invented. A score is a sorting aid built from words in the posting: it cannot tell you whether a role is still open, whether the team is good, or whether the requirements are meant literally.
      </Honest>
    </Panel>
  );
}
