/**
 * FIT SCORE (TypeScript twin of tools/vc-jobs/vcjobs/aijobs/fit.py).
 * Reads the same rules file (fit_rules.json) and follows the same steps, in the same order, so the points
 * and the signal lines match the Python scorer exactly. Checked by tools/vc-jobs/scripts/check_ts_parity.mjs
 * against tests/fixtures/fit_cases.json.
 */
export interface FitResult {
  score: number;
  band: "strong" | "good" | "stretch" | "skip";
  family: string;
  signals: string[];
  flags: string[];
}

type Rx = RegExp;
const rx = (s: string): Rx => new RegExp(s, "i");
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const fmt = (p: number) => (p > 0 ? `+${p}` : `${p}`);
const ladder = (n: number, first: number, next: number, cap: number) => (n === 0 ? 0 : Math.min(cap, first + next * (n - 1)));

export type Access = "open" | "check" | "sponsorship";

/** Build the scorer from the rules file. The rules are passed in (not imported) so Node can run this file in the parity check. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createFit(R: any) {
const C = {
  non: rx(R.non_technical.pattern),
  fam: R.families.map((f: any) => [f.name, f.base, rx(f.pattern)] as [string, number, Rx]),
  earlyT: rx(R.early.title_pattern), earlyI: rx(R.early.intern_pattern), earlyP: rx(R.early.programme_pattern), earlyD: rx(R.early.desc_pattern),
  sen: R.seniority.map((s: any) => [s.name, s.points, rx(s.pattern)] as [string, number, Rx]),
  years: new RegExp(R.years.pattern, "gi"),
  phdT: rx(R.phd.title_pattern), phdReq: rx(R.phd.required_pattern), phdM: rx(R.phd.mention_pattern),
  mast: rx(R.degree.masters_pattern), bach: rx(R.degree.bachelors_pattern),
};

function termsHit(text: string, terms: string[]): string[] {
  const low = text.toLowerCase();
  return terms.filter((t) => new RegExp("(?<![a-z0-9])" + esc(t) + "(?![a-z0-9])").test(low));
}

function bandFor(score: number): FitResult["band"] {
  const b = R.bands;
  return score >= b.strong ? "strong" : score >= b.good ? "good" : score >= b.stretch ? "stretch" : "skip";
}

function scoreJob(title: string, description = "", department = "", aiWeight = 0): FitResult {
  const sig: string[] = [];
  const flags: string[] = [];
  let total = 0;
  const add = (points: number, why: string) => {
    if (points) {
      total += points;
      sig.push(`${fmt(points)} ${why}`);
    }
  };
  const text = `${title}\n${department}\n${description}`;

  const nonTech = C.non.test(title);
  let famName = "other";
  let famBase = 0;
  for (const [name, base, r] of C.fam) if (r.test(title) && base > famBase) { famName = name; famBase = base; }
  if (famName === "other") {
    for (const [name, base, r] of C.fam) if (r.test(department) && base > famBase) { famName = name; famBase = base; }
    if (famBase) {
      famBase = Math.max(famBase - 6, 0);
      sig.push(`family from department: ${famName}`);
    }
  }
  if (nonTech) { famName = "non-technical"; famBase = 0; flags.push("non-technical role"); }
  else if (famBase) add(famBase, `role family: ${famName}`);

  const e = R.early;
  if (C.earlyT.test(title)) add(e.title_points, "early-career title");
  else if (C.earlyP.test(title)) add(e.programme_points, "residency/fellowship title");
  else if (C.earlyI.test(title)) { add(e.intern_points, "internship title"); flags.push("internship: usually needs current enrolment"); }
  else if (C.earlyD.test(description)) add(e.desc_points, "early-career wording in description");

  const d = R.degree;
  if (C.mast.test(text)) add(d.masters_points, "mentions a master's");
  else if (C.bach.test(text)) add(d.bachelors_points, "mentions a bachelor's");

  const mp = R.maths_physics;
  let hits = termsHit(text, mp.terms);
  add(ladder(hits.length, mp.first_points, mp.next_points, mp.cap), hits.length ? `maths/physics words (${hits.slice(0, 4).join(", ")})` : "");
  const cd = R.code;
  hits = termsHit(text, cd.terms);
  add(ladder(hits.length, cd.first_points, cd.next_points, cd.cap), hits.length ? `code words (${hits.slice(0, 4).join(", ")})` : "");

  const y = R.years;
  let worst: number | null = null;
  C.years.lastIndex = 0;
  for (const m of description.matchAll(C.years)) {
    const start = m.index ?? 0;
    const lo = Math.max(0, start - y.window);
    const hi = start + m[0].length + y.window;
    if (description.slice(lo, hi).toLowerCase().includes(y.context)) {
      const n = parseInt(m[1], 10);
      worst = worst === null ? n : Math.max(worst, n);
    }
  }
  if (worst !== null) {
    const tier = y.tiers.find((t: any) => worst! >= t.min);
    const pts = tier ? tier.points : 0;
    if (pts) { add(pts, `asks for ${worst}+ years of experience`); flags.push(`asks for ${worst}+ years of experience`); }
    else if (worst <= 2) add(y.low_points, "asks for 2 years or less");
  }

  const p = R.phd;
  if (C.phdT.test(title)) { add(p.title_points, "PhD in the title"); flags.push("PhD in title"); }
  else if (C.phdReq.test(description)) { add(p.required_points, "PhD stated as required"); flags.push("PhD stated as required"); }
  else if (C.phdM.test(description)) add(p.mention_points, "PhD mentioned (not as required)");

  for (const [name, pts, r] of C.sen) {
    if (r.test(title)) { add(pts, `${name} title`); flags.push(`${name}-level title`); break; }
  }

  add(aiWeight, "AI-focused employer");

  let score = Math.max(0, Math.min(100, total));
  if (famName === "non-technical") score = Math.min(score, R.non_technical.cap);
  else if (famName === "other") { score = Math.min(score, R.no_family_cap); flags.push("no technical role family recognised"); }
  return { score, band: bandFor(score), family: famName, signals: sig, flags };
}

function accessFor(regions: string[], countries: string[], remote: boolean): [Access, string] {
  const a = R.access;
  if (regions.some((x) => a.open_regions.includes(x))) return ["open", "UK or EU location: no visa needed for a UK/EU citizen"];
  if (countries.length && countries.every((c) => a.check_countries.includes(c)))
    return ["check", "Switzerland/EEA: free movement applies, but a permit or registration is still needed"];
  if (!regions.length || (remote && !countries.length)) return ["check", "location unclear or remote: confirm where you may work from"];
  return ["sponsorship", "outside the UK and EU: expect to need visa sponsorship"];
}

return { scoreJob, accessFor, bandFor };
}
