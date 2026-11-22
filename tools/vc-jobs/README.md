# vcjobs

Finds where venture-capital portfolio companies list their jobs, in the UK, US and EU.

Project page: https://web.paolo.org.uk/portfolio/vc-jobs

## Status: read this first

**This scraper has never been run against the live internet.** It was built in an environment that could not reach job boards or hiring-system APIs. Everything below was tested only against invented data (`tests/fixtures/synthetic/`, each file labelled as invented) that follows the response shapes the vendors document.

Expect to fix things on first contact. In rough order of how likely that is:

1. **Board crawling** (Getro-style and Consider-style boards, custom boards). Getro's own API is private, so boards are read from the public sitemap, company pages and schema.org JobPosting data. Whether a particular board's sitemap and markup look like what the code expects is unverified.
2. **Pinpoint** parser (least certain response shape).
3. **EU API hosts** for Greenhouse (`boards-api.eu.greenhouse.io`) and Lever (`api.eu.lever.co`). Inferred from EU board addresses seen in search; not called.
4. The other adapters (Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee, Personio): documented shapes, never called.

Start with:

```
vcjobs doctor --live        # can this machine reach the vendors at all?
vcjobs probe northzone      # what does one board look like?
vcjobs run --fund northzone --max-companies 5
```

## Install and test

```
cd tools/vc-jobs
pip install -e ".[dev]"
pytest                                   # 185 tests, offline
node scripts/check_ts_parity.mjs         # Python and TypeScript twins agree (needs Node)
```

Python 3.10+, `httpx`. Nothing else at run time. The AI layer needs the `ANTHROPIC_API_KEY` environment variable and only runs with `--ai`.

## Use

```
vcjobs funds                                      # the registry (54 funds)
vcjobs detect <url> ...                           # which hiring system is this link? (offline)
vcjobs geo "Tbilisi, Georgia"                     # how are locations classified? (offline)
vcjobs probe <fund>                               # platform, sitemap, company count (network)
vcjobs run --fund <id> [--fund <id>] --max-companies N [--own] [--ai]
vcjobs search "data" --region UK,EU --early-career
vcjobs export --format csv --region UK,EU --out jobs.csv
```

Data goes to `./vcjobs-data` (override with `--data` or `VCJOBS_DATA`). Jobs that disappear from a source are marked closed, never deleted.

Settings by environment variable: `VCJOBS_CONTACT` (default `info@paolo.org.uk`, goes in the user agent), `VCJOBS_HOMEPAGE`, `VCJOBS_MIN_DELAY` (seconds between requests to one host, default 1), `VCJOBS_TIMEOUT`, `VCJOBS_CACHE_TTL`, `VCJOBS_DATA`, `VCJOBS_LLM_MODEL`.

## How it works

Company-first: a board is an index, not a source.

1. Registry → find the fund's board and its platform.
2. List the board's companies (sitemap).
3. For each company, find its real job source, in this order: an ATS link on the board's company page; the apply link on up to three of its job pages; the company's own careers page; schema.org JobPosting data; the optional AI layer.
4. Fetch through a per-ATS adapter, normalise (location → country and region, title → function and seniority), store in SQLite, export.

Politeness, not optional: robots.txt (RFC 9309) is checked before every request and cannot be disabled; one request per second per host (or the host's Crawl-delay if longer); retries honour Retry-After; responses are cached and revalidated; body size is capped; http(s) only; the user agent names the project and gives a contact address.

The AI layer is off by default. It settles ambiguous locations and reads careers pages with no structure. Page text is treated as untrusted; a job it returns is kept only if its URL is one of the page's links and its title appears in the page text. It has a hard call budget and was tested only with a scripted stand-in.

## The fund registry

`vcjobs/data/funds.json`: 54 funds. Each carries an evidence level:

- **seen** (11): a board address came back from a search or page fetch on 2026-11-20.
- **named** (14): a third-party list names the fund as having a job board; no address captured.
- **candidate** (29): added from general knowledge, or only the fund's own careers page was seen.

"Major or well rated" is an editorial choice. No ranking was used. "Base" is approximate. Counts quoted on the project page (a16z 708 companies / 18,363 jobs; Index 15,428 jobs) were read from front pages on 2026-11-20 and change daily.

## AI jobs for me (`vcjobs ai ...`)

A second list, scored for one reader: a graduate who codes, has a physics or maths master's, and is a UK and EU citizen. Worldwide, not just UK/US/EU.

```
vcjobs ai employers [--auto] [--category frontier-lab] [--evidence seen]   # 172 employers, 9 groups (offline)
vcjobs ai programmes                  # residencies, fellowships, new-grad programmes (offline)
vcjobs ai resources                   # job boards to browse yourself; never scraped (offline)
vcjobs ai score "Research Engineer" --file ad.txt --location Zurich        # score one ad (offline)
vcjobs ai verify [--employer id] [--save]    # does each listed board answer? (network) --save marks them 'verified'
vcjobs ai run [--employer id] [--include-candidates] [--from-funds]        # fetch + score + store (network)
vcjobs ai search "research" --min-score 45 --access open,check
vcjobs ai export --format csv --min-score 45 --out ai-jobs.csv
```

- **Registry:** `vcjobs/data/ai_employers.json`. Evidence tiers: `seen` (a board URL appeared in a search result on 2026-11-22), `named` (a third party named the system), `candidate` (my own knowledge; any board token is a guess), `verified` (set locally by `ai verify --save`). Add an employer by adding one JSON entry; `tests/test_aijobs_registry.py` checks the structure and that nothing claims `seen` unless it was.
- **Scoring:** `vcjobs/aijobs/fit.py` with every number in `vcjobs/data/fit_rules.json`. Each score comes with the list of points that made it. It reads the posting's words; it is a sorting aid, not a verdict. The TypeScript twin (`src/lib/vc-jobs/fit.ts`) feeds the "Score a job ad" tool on the project page.
- **Access:** `open` (a UK or EU location), `check` (Switzerland/EEA, remote, or unclear), `sponsorship` (elsewhere). It is reported beside the score and never changes it.
- **Description length:** the funds pipeline keeps 600 characters of each description; the AI section keeps 4,000 (adapters have a `desc_chars` attribute, so nothing in the funds pipeline changed).
- **Manual-watch employers** (Google, Meta, Microsoft, Apple, Amazon, NVIDIA via Workday, and most others) have no board the scraper can read. Workday needs a POST request and this scraper only sends GET. They are links, not scraped.
- **`--from-funds`** also scores the portfolio jobs already in the database. Those rows have titles only, so they are marked `title-only`.
- Data goes to the same SQLite file, in a new `ai_jobs` table. The existing tables are untouched.

## Legal and ethical notes

- robots.txt is not permission. A board's terms of use can forbid automated access. Read them. Prefer the hiring systems' own public feeds, which is what this does.
- In *hiQ v. LinkedIn* a US appeals court held that reading public pages was not unauthorised access under the computer-misuse statute, but the case still ended with a finding that hiQ breached LinkedIn's user agreement.
- In the UK, job listings can include personal data (a recruiter's name or email). The scraper does not store recruiter names or emails. If you build on this, check ICO guidance on legitimate interests.
- This is not legal advice.

## Layout

```
vcjobs/            package (cli, pipeline, http, robots, geo, classify, llm, store, export, registry)
vcjobs/ats/        detection rules, 8 adapters, JSON-LD
vcjobs/boards/     board shapes, sitemap, company discovery
vcjobs/aijobs/     the AI-jobs section: registry, fit score, store, pipeline, export, CLI
vcjobs/data/       funds.json, gazetteer.json, ai_employers.json, fit_rules.json (shared with the site)
scripts/           make_fixtures.py, sync_site_data.py, check_ts_parity.mjs
tests/             pytest suite; fixtures/ holds the shared parity cases and invented samples
```

After editing `gazetteer.json`, `funds.json`, `ai_employers.json` or `fit_rules.json`, run `python scripts/make_fixtures.py` and `python scripts/sync_site_data.py` so the site copy and parity cases stay in step.
