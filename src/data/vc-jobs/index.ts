/**
 * DATA FOR THE VC JOBS PAGE
 *
 * funds.json and gazetteer.json are copies of the scraper's own files
 * (tools/vc-jobs/vcjobs/data/); tools/vc-jobs/tests/test_site_sync.py fails if they drift.
 * Everything else here is written by hand and says where it came from.
 */
import fundsJson from "./funds.json";
import gazetteerJson from "./gazetteer.json";
import type { Gazetteer } from "@/lib/vc-jobs/geo";

export type Evidence = "seen" | "named" | "candidate";

export interface Fund {
  id: string;
  name: string;
  domain: string;
  base: string[];
  board_url: string | null;
  board_platform: string;
  platform_basis: string;
  evidence: Evidence;
  evidence_note: string;
  own_ats: string[];
}

export const registry = fundsJson as unknown as {
  version: number;
  verified_on: string;
  evidence_levels: Record<Evidence, string>;
  funds: Fund[];
};
export const gazetteer = gazetteerJson as unknown as Gazetteer;

/** Board sizes read off two board front pages on 2026-11-20. Counts move daily. */
export const OBSERVED = {
  on: "2026-11-20",
  a16z: { companies: 708, jobs: 18363 },
  index: { jobs: 15428 },
};

export interface Platform {
  id: string;
  name: string;
  request: string;
  eu: string | null;
  paging: string;
  note: string;
}

/** The eight applicant-tracking systems the scraper talks to. Shapes follow the vendors' public documentation as I know it;
 *  none was called live from the build environment. */
export const PLATFORMS: Platform[] = [
  { id: "greenhouse", name: "Greenhouse", request: "boards-api.greenhouse.io/v1/boards/{token}/jobs?content=true", eu: "boards-api.eu.greenhouse.io", paging: "one response", note: "EU host name inferred from the EU board addresses seen (job-boards.eu.greenhouse.io); check with “vcjobs doctor --live”." },
  { id: "lever", name: "Lever", request: "api.lever.co/v0/postings/{site}?mode=json", eu: "api.eu.lever.co", paging: "one response", note: "Dates arrive as milliseconds since 1970." },
  { id: "ashby", name: "Ashby", request: "api.ashbyhq.com/posting-api/job-board/{board}", eu: null, paging: "one response", note: "Unlisted roles are skipped. Country comes as a name, so it is mapped to a code." },
  { id: "workable", name: "Workable", request: "apply.workable.com/api/v1/widget/accounts/{account}?details=true", eu: null, paging: "one response", note: "The public widget endpoint. Documentation is thinner than for the others." },
  { id: "smartrecruiters", name: "SmartRecruiters", request: "api.smartrecruiters.com/v1/companies/{id}/postings?limit=100", eu: null, paging: "offset, 100 a page", note: "Pages until totalFound is reached, with a hard stop at 5,000." },
  { id: "recruitee", name: "Recruitee", request: "{account}.recruitee.com/api/offers/", eu: null, paging: "one response", note: "Drafts are skipped." },
  { id: "personio", name: "Personio", request: "{account}.jobs.personio.de/xml", eu: null, paging: "one XML file", note: "XML, not JSON. Some accounts live on .com instead of .de." },
  { id: "pinpoint", name: "Pinpoint", request: "{account}.pinpointhq.com/postings.json", eu: null, paging: "one response", note: "Least certain of the eight: I know this shape less well." },
];

export interface Stage {
  id: string;
  title: string;
  module: string;
  takes: string;
  gives: string;
  fails: string;
}

export const STAGES: Stage[] = [
  { id: "fund", title: "Pick a fund", module: "registry.py", takes: "A fund id, or every fund with a known board address.", gives: "A board address, plus the fund's own careers page if one was seen.", fails: "No address on file. Run “vcjobs probe <fund>” to try jobs., careers., talent. and opportunities. on the fund's domain." },
  { id: "board", title: "Read the board", module: "boards/boards.py", takes: "The board's front page and robots.txt.", gives: "Which platform it looks like, and where its sitemap is.", fails: "Page unreadable, or robots.txt says no. The run stops for that fund and says why." },
  { id: "companies", title: "List its companies", module: "boards/boards.py", takes: "The sitemap (or links on the front page if there is none).", gives: "One page address per portfolio company.", fails: "A sitemap with an unfamiliar URL shape lists nothing; the front-page links are the fallback." },
  { id: "source", title: "Find each company's job list", module: "pipeline.py", takes: "The company's page on the board, then its website if needed.", gives: "An applicant-tracking system and company id, or a page with schema.org job data.", fails: "Nothing found: the company is reported as unresolved, never guessed." },
  { id: "fetch", title: "Fetch the jobs", module: "ats/adapters.py", takes: "One public endpoint per company.", gives: "Title, place, link, date, team for every open role.", fails: "A changed response shape gives skipped records and a count, not a crash." },
  { id: "tidy", title: "Work out where and what", module: "geo.py, classify.py", takes: "Raw location and title text.", gives: "Country, UK / US / EU, remote or not, function, seniority, early-career flag.", fails: "Ambiguous places stay ambiguous and low confidence." },
  { id: "keep", title: "Store and export", module: "store.py, export.py", takes: "Normalised jobs.", gives: "SQLite, CSV, JSON and a small summary file. Jobs that vanish are marked closed.", fails: "Nothing is ever deleted." },
];

export interface ResolveRung { id: string; title: string; why: string; cost: string }

export const LADDER: ResolveRung[] = [
  { id: "board-link", title: "A link on the board's company page", why: "The board already shows where applications go. One request, already in hand.", cost: "0 extra" },
  { id: "job-page", title: "The apply link on one of its job pages", why: "Job pages usually name the real system. Up to three are read.", cost: "1 to 3" },
  { id: "careers-page", title: "The careers page on the company's own site", why: "Found by link text and path, then checked for a system link.", cost: "2 to 4" },
  { id: "jsonld", title: "schema.org JobPosting data on a page", why: "Google asks every site to publish it, so most careers pages do.", cost: "0 extra" },
  { id: "llm", title: "The AI layer, if switched on", why: "Reads a page with no structure. Its answer is thrown out unless the page itself backs it up.", cost: "1 model call" },
];

export const SOURCES: { label: string; href: string }[] = [
  { label: "RFC 9309: Robots Exclusion Protocol", href: "https://www.rfc-editor.org/rfc/rfc9309" },
  { label: "schema.org: JobPosting", href: "https://schema.org/JobPosting" },
  { label: "Duke Career Hub: venture capital job boards, newsletters and talent networks", href: "https://careerhub.students.duke.edu/resources/venture-capital-job-boards-newsletters-talent-networks/" },
  { label: "Consider: job boards for investors", href: "https://consider.com/help/job-boards" },
  { label: "Greenhouse Job Board API", href: "https://developers.greenhouse.io/job-board.html" },
  { label: "Lever Postings API", href: "https://github.com/lever/postings-api" },
  { label: "Ashby public job posting API", href: "https://developers.ashbyhq.com/docs/public-job-posting-api" },
];
