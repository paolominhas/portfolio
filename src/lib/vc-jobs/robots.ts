/**
 * ROBOTS.TXT (RFC 9309) — TypeScript twin of tools/vc-jobs/vcjobs/robots.py.
 * Longest matching rule wins, Allow beats Disallow on a tie, * and $ wildcards,
 * product-token group selection. Checked by tools/vc-jobs/scripts/check_ts_parity.mjs.
 */

interface Group {
  agents: string[];
  rules: ["allow" | "disallow", string][];
  crawlDelay: number | null;
}

export interface Robots {
  groups: Group[];
}

export function parseRobots(text: string): Robots {
  const groups: Group[] = [];
  let cur: Group | null = null;
  let lastWasAgent = false;
  for (const rawLine of (text || "").split(/\r?\n/)) {
    const line = rawLine.split("#", 1)[0].trim();
    if (!line || !line.includes(":")) continue;
    const i = line.indexOf(":");
    const key = line.slice(0, i).trim().toLowerCase();
    const val = line.slice(i + 1).trim();
    if (key === "user-agent") {
      if (cur === null || !lastWasAgent) {
        cur = { agents: [], rules: [], crawlDelay: null };
        groups.push(cur);
      }
      cur.agents.push(val);
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (cur === null) continue;
    if (key === "allow" || key === "disallow") cur.rules.push([key, val]);
    else if (key === "crawl-delay") {
      const n = val === "" ? NaN : Number(val);
      if (Number.isFinite(n)) cur.crawlDelay = n;
    }
  }
  return { groups };
}

function group(r: Robots, agent: string): Group | null {
  const token = agent.split("/")[0].trim().toLowerCase();
  let best: Group | null = null;
  let bestLen = -1;
  for (const g of r.groups) {
    for (const a0 of g.agents) {
      const a = a0.toLowerCase();
      if (a === "*") continue;
      if (token.startsWith(a) || a === token) {
        if (a.length > bestLen) {
          best = g;
          bestLen = a.length;
        }
      }
    }
  }
  if (best) return best;
  const merged = r.groups.filter((g) => g.agents.some((a) => a.toLowerCase() === "*"));
  if (!merged.length) return null;
  const out: Group = { agents: ["*"], rules: [], crawlDelay: null };
  for (const g of merged) {
    out.rules.push(...g.rules);
    if (g.crawlDelay !== null) out.crawlDelay = g.crawlDelay;
  }
  return out;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function unquote(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function matches(pattern: string, path: string): boolean {
  let p = pattern;
  const anchored = p.endsWith("$");
  if (anchored) p = p.slice(0, -1);
  const rx = [...p].map((ch) => (ch === "*" ? ".*" : esc(ch))).join("");
  return new RegExp("^" + rx + (anchored ? "$" : "")).test(path);
}

export function robotsAllowed(r: Robots, agent: string, url: string): boolean {
  const g = group(r, agent);
  if (!g) return true;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  let path = u.pathname || "/";
  if (u.search) path += u.search;
  path = unquote(path);
  let bestLen = -1;
  let verdict = true;
  for (const [kind, pat] of g.rules) {
    if (pat === "") continue;
    if (matches(unquote(pat), path)) {
      const ln = pat.length;
      if (ln > bestLen || (ln === bestLen && kind === "allow")) {
        bestLen = ln;
        verdict = kind === "allow";
      }
    }
  }
  return verdict;
}

export function robotsCrawlDelay(r: Robots, agent: string): number | null {
  const g = group(r, agent);
  return g ? g.crawlDelay : null;
}
