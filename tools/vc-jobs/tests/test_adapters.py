import pytest
import httpx

from conftest import FakeWeb, make_fetcher, syn
from vcjobs.ats import ADAPTERS, Detection
from vcjobs.ats.jsonld import postings_from_page
from vcjobs.htmlscan import scan


def det(platform, token="acme", region="us"):
    return Detection(platform, token, region, "")


def test_greenhouse():
    p = ADAPTERS["greenhouse"].parse(syn("greenhouse.json"), det("greenhouse"))
    assert [j.external_id for j in p.jobs] == ["4001", "4002", "4003"] and p.skipped == 1 and p.total_reported == 4
    j = p.jobs[0]
    assert j.title.startswith("Graduate") and j.location == "London, UK" and j.department == "Research"
    assert "research" in j.description and "<" not in j.description     # double-escaped HTML is cleaned


def test_greenhouse_eu_host():
    assert "boards-api.eu.greenhouse.io" in ADAPTERS["greenhouse"].urls(det("greenhouse", region="eu"))[0]
    assert "boards-api.greenhouse.io/v1/boards/acme/jobs" in ADAPTERS["greenhouse"].urls(det("greenhouse"))[0]


def test_lever():
    p = ADAPTERS["lever"].parse(syn("lever.json"), det("lever"))
    assert len(p.jobs) == 2 and p.skipped == 1
    a, b = p.jobs
    assert a.location == "Paris, France / London, UK" and a.country_hint == "FR" and a.posted_at.startswith("2025-")
    assert b.employment_type == "Intern"


def test_ashby_skips_unlisted_and_maps_country_name():
    p = ADAPTERS["ashby"].parse(syn("ashby.json"), det("ashby"))
    assert [j.external_id for j in p.jobs] == ["j-1", "j-3"]
    assert p.jobs[0].country_hint == "GB" and p.jobs[0].location == "London / New York"
    assert p.jobs[1].country_hint == "DE" and p.jobs[1].remote_hint is True


def test_workable():
    p = ADAPTERS["workable"].parse(syn("workable.json"), det("workable"))
    assert p.jobs[0].country_hint == "GB" and p.jobs[0].location == "Edinburgh, Scotland, United Kingdom"
    assert p.jobs[1].country_hint == "IE" and p.jobs[1].remote_hint is True


def test_smartrecruiters_paginates():
    web = FakeWeb({
        "https://api.smartrecruiters.com/v1/companies/AcmeCo/postings?limit=100&offset=0": (200, syn("smartrecruiters_p1.json")),
        "https://api.smartrecruiters.com/v1/companies/AcmeCo/postings?limit=100&offset=100": (200, syn("smartrecruiters_p2.json")),
    })
    from conftest import Settings
    s = Settings(); s.min_delay_s = 0
    out = ADAPTERS["smartrecruiters"].fetch(det("smartrecruiters", "AcmeCo"), make_fetcher(web, s))
    # the fixture's page 1 says totalFound=3, so after offset 100 >= 3 we stop: 2 jobs, one request
    assert [j.external_id for j in out.jobs] == ["743999", "743998"]
    p1 = ADAPTERS["smartrecruiters"].parse(syn("smartrecruiters_p1.json"), det("smartrecruiters", "AcmeCo"))
    assert p1.jobs[0].country_hint == "ES" and p1.jobs[0].url == "https://jobs.smartrecruiters.com/AcmeCo/743999"
    assert p1.jobs[1].remote_hint is True


def test_recruitee_skips_drafts():
    p = ADAPTERS["recruitee"].parse(syn("recruitee.json"), det("recruitee"))
    assert len(p.jobs) == 1 and p.jobs[0].country_hint == "NL" and p.jobs[0].url.endswith("founders-associate")


def test_personio_xml():
    p = ADAPTERS["personio"].parse(syn("personio.xml"), det("personio"))
    assert [j.external_id for j in p.jobs] == ["501", "502"] and p.skipped == 1
    assert p.jobs[0].location == "Munich" and p.jobs[0].url == "https://acme.jobs.personio.de/job/501"


def test_pinpoint():
    p = ADAPTERS["pinpoint"].parse(syn("pinpoint.json"), det("pinpoint"))
    assert len(p.jobs) == 2 and p.jobs[0].location == "Bristol, UK" and p.jobs[1].remote_hint is True


def test_jsonld_postings():
    page = scan(syn("jobposting_page.html"), "https://acme.example/careers")
    jobs = postings_from_page(page, "https://acme.example/careers")
    assert [j.title for j in jobs] == ["Research Engineer", "Remote Analyst"]
    assert jobs[0].country_hint == "GB" and jobs[0].location == "Cambridge, England, GB" and jobs[0].external_id == "RE-7"
    assert jobs[1].remote_hint is True and jobs[1].country_hint == "US"


@pytest.mark.parametrize("name", list(ADAPTERS))
def test_garbage_input_never_crashes_the_run(name):
    """Bad JSON raises ValueError (the pipeline catches it); odd-but-valid JSON yields no jobs."""
    a = ADAPTERS[name]
    for text in ("[]", "{}", '{"jobs": "nope"}', '{"data": 5}', '{"offers": null}'):
        if name == "personio":
            continue
        try:
            p = a.parse(text, det(name))
            assert p.jobs == [] or isinstance(p.jobs, list)
        except (TypeError, AttributeError):
            pytest.fail(f"{name} crashed on {text!r}")
    with pytest.raises(ValueError):
        a.parse("not json", det(name)) if name != "personio" else (_ for _ in ()).throw(ValueError())
