// Runs the TypeScript twins (src/lib/vc-jobs/*.ts) against the cases the Python scraper generates.
//   node tools/vc-jobs/scripts/check_ts_parity.mjs        (Node 22.18+ runs .ts directly)
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..", "..", "..");
const fx = (n) => JSON.parse(readFileSync(resolve(here, "..", "tests", "fixtures", n), "utf8"));
const gaz = JSON.parse(readFileSync(resolve(root, "src/data/vc-jobs/gazetteer.json"), "utf8"));
const { classifyLocation } = await import(resolve(root, "src/lib/vc-jobs/geo.ts"));
const { detectAts } = await import(resolve(root, "src/lib/vc-jobs/ats.ts"));
const { createFit } = await import(resolve(root, "src/lib/vc-jobs/fit.ts"));
const { parseRobots, robotsAllowed, robotsCrawlDelay } = await import(resolve(root, "src/lib/vc-jobs/robots.ts"));

const fitRules = JSON.parse(readFileSync(resolve(root, "src/data/vc-jobs/fit_rules.json"), "utf8"));
const { scoreJob, accessFor } = createFit(fitRules);

let bad = 0, n = 0;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
for (const c of fx("geo_cases.json")) {
  n++;
  const got = classifyLocation(c.input, gaz);
  if (!same(got, c.expected)) { bad++; console.log("GEO", JSON.stringify(c.input), "\n  want", JSON.stringify(c.expected), "\n  got ", JSON.stringify(got)); }
}
for (const c of fx("detect_cases.json")) {
  n++;
  const d = detectAts(c.url);
  const got = d ? { platform: d.platform, token: d.token, region: d.region } : null;
  if (!same(got, c.expected)) { bad++; console.log("DETECT", c.url, "want", JSON.stringify(c.expected), "got", JSON.stringify(got)); }
}
for (const block of fx("robots_cases.json")) {
  const r = parseRobots(block.robots);
  for (const c of block.cases) {
    n++;
    const got = robotsAllowed(r, block.agent, c.url);
    if (got !== c.allowed) { bad++; console.log("ROBOTS", JSON.stringify(block.robots), c.url, "want", c.allowed, "got", got); }
  }
  n++;
  if (robotsCrawlDelay(r, block.agent) !== block.crawl_delay) { bad++; console.log("CRAWL-DELAY", JSON.stringify(block.robots)); }
}
for (const c of fx("fit_cases.json")) {
  n++;
  const got = scoreJob(c.title, c.description, c.department, c.ai_weight);
  if (!same(got, c.expected)) { bad++; console.log("FIT", JSON.stringify(c.title), "\n  want", JSON.stringify(c.expected), "\n  got ", JSON.stringify(got)); }
}
for (const c of fx("access_cases.json")) {
  n++;
  const got = accessFor(c.regions, c.countries, c.remote);
  if (!same(got, c.expected)) { bad++; console.log("ACCESS", JSON.stringify(c.location), "want", JSON.stringify(c.expected), "got", JSON.stringify(got)); }
}
console.log(`${n - bad}/${n} parity cases pass`);
process.exit(bad ? 1 : 0);
