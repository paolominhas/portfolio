import json

import httpx

from conftest import FakeWeb, make_fetcher, syn
from vcjobs.export import dedupe_rows, summary, to_csv, to_json
from vcjobs.models import Fund
from vcjobs.pipeline import Pipeline, Stats, normalise
from vcjobs.models import RawJob

B = "https://jobs.example-vc.com"
FUND = Fund(id="example-vc", name="Example VC", domain="example-vc.com", base=["UK"], board_url=B + "/jobs")


def sitemap(*paths):
    return '<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + "".join(f"<url><loc>{B}{p}</loc></url>" for p in paths) + "</urlset>"


def build_web(greenhouse_body=None, extra=None):
    gh = greenhouse_body or syn("greenhouse.json")
    pages = {
        B + "/jobs": (200, f'<html><body><a href="/companies/acme-labs">Acme</a><a href="/companies/bolt-bio">Bolt</a><a href="/companies/cirrus">Cirrus</a><a href="/companies/delta">Delta</a><a href="/companies/acme-labs/jobs/1-x">x</a><a href="/companies/bolt-bio/jobs/55-x">x</a></body></html>'),
        B + "/robots.txt": (200, f"User-agent: *\nDisallow: /admin\nSitemap: {B}/sitemap.xml\n"),
        B + "/sitemap.xml": (200, sitemap("/companies/acme-labs", "/companies/bolt-bio", "/companies/cirrus", "/companies/delta",
                                          "/companies/acme-labs/jobs/1-x", "/companies/bolt-bio/jobs/55-x")),
        # acme-labs: the board page links straight to its Greenhouse board
        B + "/companies/acme-labs": (200, '<a href="https://job-boards.greenhouse.io/acme-labs">Open roles</a>'),
        "https://boards-api.greenhouse.io/v1/boards/acme-labs/jobs?content=true": (200, gh),
        # bolt-bio: no link on the company page; the apply link on a job page names Lever
        B + "/companies/bolt-bio": (200, '<a href="/companies/bolt-bio/jobs/55-x">Postdoc-level Scientist</a>'),
        B + "/companies/bolt-bio/jobs/55-x": (200, '<a href="https://jobs.lever.co/bolt-bio/a1b2">Apply</a>'),
        "https://api.lever.co/v0/postings/bolt-bio?mode=json": (200, syn("lever.json")),
        # cirrus: only a website; its careers page carries JSON-LD
        B + "/companies/cirrus": (200, '<a href="https://cirrus.example/">Website</a><a href="https://twitter.com/cirrus">X</a>'),
        "https://cirrus.example/": (200, '<a href="/careers">Careers</a>'),
        "https://cirrus.example/careers": (200, syn("jobposting_page.html")),
        # delta: the page is gone
    }
    pages.update(extra or {})
    return FakeWeb(pages)


def test_end_to_end(settings, store):
    web = build_web()
    f = make_fetcher(web, settings)
    stats = Pipeline(f, store, workers=2).run_fund(FUND)
    assert stats.companies == 4 and stats.resolved == 3 and stats.unresolved == ["example-vc/delta"]
    assert stats.by_platform == {"greenhouse": 1, "lever": 1, "jsonld": 1}
    rows = store.query()
    by_co = {}
    for r in rows:
        by_co.setdefault(r["company_slug"], []).append(r)
    assert set(by_co) == {"acme-labs", "bolt-bio", "cirrus"}
    assert len(by_co["acme-labs"]) == 3 and len(by_co["bolt-bio"]) == 2 and len(by_co["cirrus"]) == 2
    gh = {r["external_id"]: r for r in by_co["acme-labs"]}
    assert gh["4001"]["regions"] == ["UK"] and gh["4001"]["early_career"] and gh["4001"]["function"] == "data_ml"
    assert gh["4002"]["regions"] == ["US"] and gh["4002"]["remote"] and gh["4002"]["seniority"] == "senior"
    assert gh["4003"]["regions"] == ["EU"]
    lever = {r["external_id"]: r for r in by_co["bolt-bio"]}
    assert lever["c3d4"]["early_career"] and lever["c3d4"]["regions"] == ["US"]
    assert lever["a1b2"]["regions"] == ["EU"] and not lever["a1b2"]["remote"]
    assert {r["source"] for r in rows} == {"greenhouse", "lever", "jsonld"}
    # politeness: robots.txt read once per host, sitemap read once, no request to a disallowed path
    assert len(web.fetched(B + "/robots.txt")) == 1 and len(web.fetched(B + "/sitemap.xml")) == 1
    # company-first: the board's job pages were not crawled for acme-labs (its ATS was on the company page)
    assert web.fetched(B + "/companies/acme-labs/jobs/1-x") == []


def test_jobs_that_disappear_are_closed_not_deleted(settings, store):
    f1 = make_fetcher(build_web(), settings)
    Pipeline(f1, store).run_fund(FUND)
    smaller = json.dumps({"jobs": json.loads(syn("greenhouse.json"))["jobs"][:2]})
    f2 = make_fetcher(build_web(greenhouse_body=smaller), settings)
    s2 = Pipeline(f2, store).run_fund(FUND)
    assert s2.closed_jobs == 1
    open_ids = {r["external_id"] for r in store.query() if r["company_slug"] == "acme-labs"}
    assert open_ids == {"4001", "4002"}
    all_ids = {r["external_id"] for r in store.query(open_only=False) if r["company_slug"] == "acme-labs"}
    assert all_ids == {"4001", "4002", "4003"}


def test_failing_company_is_reported_and_does_not_stop_the_run(settings, store):
    web = build_web(extra={"https://boards-api.greenhouse.io/v1/boards/acme-labs/jobs?content=true": (500, "boom")})
    settings.max_retries = 0
    stats = Pipeline(make_fetcher(web, settings), store).run_fund(FUND)
    assert any("acme-labs" in e for e in stats.errors)
    assert {r["company_slug"] for r in store.query()} == {"bolt-bio", "cirrus"}


def test_bad_json_from_an_ats_is_an_error_not_a_crash(settings, store):
    web = build_web(greenhouse_body="<html>maintenance</html>")
    stats = Pipeline(make_fetcher(web, settings), store).run_fund(FUND)
    assert any("acme-labs" in e for e in stats.errors) and stats.resolved >= 2


def test_robots_disallow_on_company_page(settings, store):
    web = build_web(extra={B + "/robots.txt": (200, f"User-agent: *\nDisallow: /companies/cirrus\nSitemap: {B}/sitemap.xml\n")})
    f = make_fetcher(web, settings)
    stats = Pipeline(f, store).run_fund(FUND)
    assert "cirrus" not in {r["company_slug"] for r in store.query()}
    assert any("robots" in e for e in stats.errors) and f.blocked_by_robots


def test_max_companies_limits_requests(settings, store):
    web = build_web()
    stats = Pipeline(make_fetcher(web, settings), store).run_fund(FUND, max_companies=1)
    assert stats.companies == 1 and len(store.query()) == 3


def test_same_ats_job_reached_from_two_funds_keeps_both_funds(settings, store):
    web = build_web()
    p = Pipeline(make_fetcher(web, settings), store)
    p.run_fund(FUND, max_companies=1)
    other = Fund(id="other-vc", name="Other VC", domain="other.com", base=["US"], board_url=B + "/jobs")
    p.run_fund(other, max_companies=1)
    rows = store.query()
    assert len(rows) == 3 and all(set(r["fund_ids"]) == {"example-vc", "other-vc"} for r in rows)


def test_exports(settings, store):
    Pipeline(make_fetcher(build_web(), settings), store).run_fund(FUND)
    rows = dedupe_rows(store.query(regions=["UK"]))
    assert {r["title"] for r in rows} >= {"Graduate Machine Learning Engineer"}
    assert "company,title,location" in to_csv(rows).splitlines()[0]
    assert isinstance(json.loads(to_json(rows)), list)
    s = summary(store, fixture=True)
    assert s["fixture"] is True and s["jobs_open"] == 7 and s["by_region"]["UK"] >= 1 and s["early_career"] >= 2


def test_dedupe_prefers_real_ats_over_scraped_copy():
    rows = [
        {"dedupe": "k", "key": "a", "source": "jsonld"}, {"dedupe": "k", "key": "b", "source": "greenhouse"},
        {"dedupe": "", "key": "c", "source": "lever"}]
    assert [r["key"] for r in dedupe_rows(rows)] == ["b", "c"]


def test_normalise_uses_structured_country():
    j = normalise(RawJob(source="ashby", external_id="1", title="Intern", url="u", location="Cambridge", country_hint="GB"), "Acme", "acme", ["f"])
    assert j.regions == ["UK"] and j.geo_confidence == "high" and j.early_career
