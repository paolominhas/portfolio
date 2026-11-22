/**
 * LOCATION CLASSIFIER (TypeScript twin of tools/vc-jobs/vcjobs/geo.py)
 *
 * Same steps, same gazetteer (src/data/vc-jobs/gazetteer.json), same answers:
 * tools/vc-jobs/scripts/check_ts_parity.mjs runs this file against the cases the Python code generates.
 * No imports on purpose, so Node can run it directly for that check.
 */

export type Region = "UK" | "US" | "EU" | "EUROPE_OTHER" | "OTHER";
export const REGION_ORDER: Region[] = ["UK", "US", "EU", "EUROPE_OTHER", "OTHER"];

export interface Gazetteer {
  countries: Record<string, { name: string; region: Region; aliases: string[] }>;
  macro: Record<string, { regions: Region[]; broad: boolean }>;
  remote_words: string[];
  noise_words: string[];
  us_states: Record<string, string>;
  us_state_names: Record<string, string>;
  ca_provinces: Record<string, string>;
  ca_province_names: Record<string, string>;
  cities: Record<string, string>;
  ambiguous_cities: Record<string, { candidates: string[]; default: string | null }>;
}

export interface GeoResult {
  countries: string[];
  regions: Region[];
  remote: boolean;
  broad: boolean;
  ambiguous: boolean;
  confidence: "high" | "medium" | "low";
  unresolved: string[];
}

type Hit =
  | { kind: "macro"; regions: Region[]; broad: boolean }
  | { kind: "country" | "city" | "state" | "code"; countries: string[] }
  | { kind: "ambiguous"; name: string; candidates: string[]; default: string | null };

const ALT_SPLIT = /[;|/·•]|\s+or\s+|\s+and\s+|\s*&\s*|\s*\+\s*/i;
const PART_SPLIT = /[,()–—]|\s-\s/;

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function norm(s: string | null | undefined): string {
  let t = (s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "");
  t = t.toLowerCase().replace(/ß/g, "ss");
  t = t.replace(/[’'`]/g, "");
  t = t.replace(/\./g, "");
  t = t.replace(/[-–—_]/g, " ");
  return t.replace(/\s+/g, " ").trim();
}

function stripNoise(t: string, noise: string[]): string {
  const sorted = [...noise].sort((a, b) => b.length - a.length);
  let out = t;
  for (const w of sorted) out = out.replace(new RegExp(`\\b${esc(w)}\\b`, "g"), " ");
  return out.replace(/\s+/g, " ").trim();
}

function aliasMap(g: Gazetteer): Record<string, string> {
  const m: Record<string, string> = {};
  for (const [iso, c] of Object.entries(g.countries)) for (const a of c.aliases) m[a] = iso;
  return m;
}

function codeCandidates(code: string, g: Gazetteer): string[] {
  const out: string[] = [];
  if (code in g.us_states) out.push("US");
  if (code in g.ca_provinces) out.push("CA");
  if (code in g.countries && !out.includes(code)) out.push(code);
  return out;
}

const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

function lookup(t: string, raw: string, g: Gazetteer, alias: Record<string, string>, nparts: number, depth = 0): Hit[] {
  if (!t) return [];
  if (has(g.macro, t)) return [{ kind: "macro", regions: g.macro[t].regions, broad: g.macro[t].broad }];
  if (has(alias, t)) return [{ kind: "country", countries: [alias[t]] }];
  if (has(g.cities, t)) return [{ kind: "city", countries: [g.cities[t]] }];
  if (has(g.ambiguous_cities, t)) {
    const a = g.ambiguous_cities[t];
    return [{ kind: "ambiguous", name: t, candidates: a.candidates, default: a.default }];
  }
  if (has(g.ca_province_names, t)) return [{ kind: "state", countries: ["CA"] }];
  if (has(g.us_state_names, t)) return [{ kind: "state", countries: ["US"] }];
  const rawT = raw.trim();
  if (/^[A-Z]{2}$/.test(rawT)) {
    const cands = codeCandidates(rawT, g);
    if (cands.length === 1) return [{ kind: "code", countries: cands }];
    if (cands.length > 1) {
      let def = nparts === 1 ? cands[cands.length - 1] : cands[0];
      if (nparts === 1 && cands.includes("US") && cands.length === 2) def = cands.filter((c) => c !== "US")[0];
      return [{ kind: "ambiguous", name: rawT, candidates: cands, default: def }];
    }
  }
  const words = t.split(" ");
  const rawWords = rawT.split(/\s+/).filter((w) => w.length > 0);
  if (depth === 0 && words.length >= 2) {
    if (rawWords.length === words.length && /^[A-Z]{2}$/.test(rawWords[rawWords.length - 1])) {
      const last = rawWords[rawWords.length - 1];
      const cands = codeCandidates(last, g);
      const head = words.slice(0, -1).join(" ");
      const headHits = lookup(head, rawWords.slice(0, -1).join(" "), g, alias, nparts, 1);
      if (headHits.length && cands.length) {
        const tail: Hit =
          cands.length === 1
            ? { kind: "code", countries: cands }
            : { kind: "ambiguous", name: last, candidates: cands, default: cands[0] };
        return [...headHits, tail];
      }
    }
    for (const k of [3, 2, 1]) {
      if (words.length > k) {
        const tailT = words.slice(-k).join(" ");
        const head = words.slice(0, -k).join(" ");
        if (has(alias, tailT)) {
          const headHits = lookup(head, rawWords.slice(0, -k).join(" "), g, alias, nparts, 1);
          if (headHits.length) return [...headHits, { kind: "country", countries: [alias[tailT]] }];
        }
      }
    }
  }
  return [];
}

function resolvePart(raw: string, g: Gazetteer, alias: Record<string, string>, nparts: number): [Hit[], string | null] {
  const t = norm(raw);
  if (!t) return [[], null];
  const tries = [t];
  const t2 = stripNoise(t, g.noise_words);
  if (t2 !== t) tries.push(t2);
  for (const cand of tries) {
    if (!cand) return [[], null];
    const hits = lookup(cand, raw, g, alias, nparts);
    if (hits.length) return [hits, null];
  }
  return [[], t];
}

function pickAmbiguous(h: Extract<Hit, { kind: "ambiguous" }>, context: Set<string>): [string | null, "context" | "default" | "none"] {
  const inter = h.candidates.filter((c) => context.has(c));
  if (inter.length >= 1) return [inter[0], "context"];
  if (h.default) return [h.default, "default"];
  return [null, "none"];
}

export function classifyLocation(raw: string | null | undefined, g: Gazetteer): GeoResult {
  const alias = aliasMap(g);
  const text = raw ?? "";
  const nAll = norm(text);
  const remote = g.remote_words.some((w) => new RegExp(`\\b${esc(w)}\\b`).test(nAll));

  const countries = new Set<string>();
  const macroRegions = new Set<Region>();
  let broad = false;
  let ambiguous = false;
  let conflict = false;
  const unresolved: string[] = [];
  let anyHit = false;

  for (const alt of text.split(ALT_SPLIT)) {
    if (!alt || !alt.trim()) continue;
    const parts = alt.split(PART_SPLIT).filter((p) => p && p.trim());
    const hits: Hit[] = [];
    for (const p of parts) {
      const [h, bad] = resolvePart(p, g, alias, parts.length);
      hits.push(...h);
      if (bad) unresolved.push(bad);
    }
    const definite = new Set<string>();
    for (const h of hits) if (h.kind === "country" || h.kind === "city" || h.kind === "state" || h.kind === "code") h.countries.forEach((c) => definite.add(c));
    const altCountries = new Set<string>(definite);
    const amb = hits.filter((h): h is Extract<Hit, { kind: "ambiguous" }> => h.kind === "ambiguous");
    let shared = new Set<string>();
    if (amb.length >= 2) {
      shared = new Set(amb[0].candidates);
      for (const h of amb.slice(1)) shared = new Set([...shared].filter((c) => h.candidates.includes(c)));
    }
    const context = definite.size ? definite : shared;
    for (const h of hits) {
      if (h.kind === "macro") {
        h.regions.forEach((r) => macroRegions.add(r));
        broad = broad || h.broad;
        anyHit = true;
      } else if (h.kind === "ambiguous") {
        const [c, how] = pickAmbiguous(h, context);
        if (c) {
          altCountries.add(c);
          if (how === "default") ambiguous = true;
        } else {
          ambiguous = true;
          unresolved.push(h.name);
        }
      }
    }
    if (definite.size > 1) conflict = true;
    if (altCountries.size) anyHit = true;
    altCountries.forEach((c) => countries.add(c));
  }

  const regionSet = new Set<Region>(macroRegions);
  countries.forEach((c) => {
    if (g.countries[c]) regionSet.add(g.countries[c].region);
  });

  let conf: GeoResult["confidence"];
  if (conflict) conf = "low";
  else if (!anyHit) conf = remote && !unresolved.length ? "medium" : "low";
  else if (unresolved.length && !countries.size) conf = "low";
  else if (ambiguous || unresolved.length || broad) conf = "medium";
  else conf = "high";
  if (ambiguous && !countries.size && !macroRegions.size) conf = "low";

  return {
    countries: [...countries].sort(),
    regions: REGION_ORDER.filter((r) => regionSet.has(r)),
    remote,
    broad,
    ambiguous,
    confidence: conf,
    unresolved: [...new Set(unresolved)].sort(),
  };
}
