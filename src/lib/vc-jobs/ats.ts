/**
 * ATS DETECTOR (TypeScript twin of tools/vc-jobs/vcjobs/ats/detect.py, URL rules only).
 * Same rule table; checked by tools/vc-jobs/scripts/check_ts_parity.mjs.
 */

export interface Detection {
  platform: string;
  token: string;
  region: "us" | "eu";
}

const RULES: [string, "us" | "eu", string][] = [
  ["greenhouse", "eu", "(?:job-boards|boards)\\.eu\\.greenhouse\\.io/(?:embed/job_board\\?for=)?(?<token>[A-Za-z0-9_%.-]+)"],
  ["greenhouse", "us", "(?:job-boards|boards)\\.greenhouse\\.io/(?:embed/job_board(?:/js)?\\?for=)?(?<token>[A-Za-z0-9_%.-]+)"],
  ["greenhouse", "us", "boards-api\\.greenhouse\\.io/v1/boards/(?<token>[A-Za-z0-9_%.-]+)"],
  ["lever", "eu", "(?:jobs|api)\\.eu\\.lever\\.co/(?:v0/postings/)?(?<token>[A-Za-z0-9_.-]+)"],
  ["lever", "us", "(?:jobs|api)\\.lever\\.co/(?:v0/postings/)?(?<token>[A-Za-z0-9_.-]+)"],
  ["ashby", "us", "jobs\\.ashbyhq\\.com/(?<token>[A-Za-z0-9_.%-]+)"],
  ["ashby", "us", "api\\.ashbyhq\\.com/posting-api/job-board/(?<token>[A-Za-z0-9_.%-]+)"],
  ["workable", "us", "apply\\.workable\\.com/(?:api/v\\d/(?:widget/)?accounts/)?(?<token>[A-Za-z0-9_-]+)"],
  ["workable", "us", "(?<token>[A-Za-z0-9-]+)\\.workable\\.com"],
  ["smartrecruiters", "us", "(?:jobs|careers)\\.smartrecruiters\\.com/(?<token>[A-Za-z0-9_-]+)"],
  ["smartrecruiters", "us", "api\\.smartrecruiters\\.com/v1/companies/(?<token>[A-Za-z0-9_-]+)"],
  ["recruitee", "us", "(?<token>[a-z0-9-]+)\\.recruitee\\.com"],
  ["personio", "us", "(?<token>[a-z0-9-]+)\\.jobs\\.personio\\.(?:de|com)"],
  ["pinpoint", "us", "(?<token>[a-z0-9-]+)\\.pinpointhq\\.com"],
];

const NOT_TOKENS: Record<string, string[]> = {
  greenhouse: ["embed", "jobs", "v1", "api", "boards", "js", "www"],
  lever: ["v0", "postings", "jobs", "www"],
  ashby: ["api", "posting-api", "www"],
  workable: ["api", "www", "apply", "careers", "help", "resources"],
  smartrecruiters: ["www", "api", "careers", "jobs", "v1"],
  recruitee: ["www", "api", "careers", "support", "app", "help", "docs", "blog", "status"],
  personio: ["www", "api", "developer"],
  pinpoint: ["www", "api", "help", "support", "developers", "app"],
};

const COMPILED = RULES.map(([platform, region, rx]) => ({ platform, region, rx: new RegExp(rx, "i") }));

function unquote(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** The API request the scraper's adapter would make for a detection. */
export function apiUrl(d: Detection): string {
  switch (d.platform) {
    case "greenhouse":
      return `https://${d.region === "eu" ? "boards-api.eu.greenhouse.io" : "boards-api.greenhouse.io"}/v1/boards/${d.token}/jobs?content=true`;
    case "lever":
      return `https://${d.region === "eu" ? "api.eu.lever.co" : "api.lever.co"}/v0/postings/${d.token}?mode=json`;
    case "ashby":
      return `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(d.token)}?includeCompensation=false`;
    case "workable":
      return `https://apply.workable.com/api/v1/widget/accounts/${d.token}?details=true`;
    case "smartrecruiters":
      return `https://api.smartrecruiters.com/v1/companies/${d.token}/postings?limit=100&offset=0`;
    case "recruitee":
      return `https://${d.token}.recruitee.com/api/offers/`;
    case "personio":
      return `https://${d.token}.jobs.personio.de/xml?language=en`;
    case "pinpoint":
      return `https://${d.token}.pinpointhq.com/postings.json`;
    default:
      return "";
  }
}

export function detectAts(url: string): Detection | null {
  const u = unquote(url || "").trim();
  if (!u) return null;
  for (const { platform, region, rx } of COMPILED) {
    const m = rx.exec(u);
    if (!m || !m.groups) continue;
    const token = m.groups.token;
    if ((NOT_TOKENS[platform] ?? []).includes(token.toLowerCase())) continue;
    return { platform, token, region };
  }
  return null;
}
