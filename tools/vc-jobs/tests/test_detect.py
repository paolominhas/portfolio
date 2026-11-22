import json

import pytest

from conftest import FIX
from vcjobs.ats.detect import detect_ats, detect_in_page


@pytest.mark.parametrize("url,platform,token,region", [
    ("https://job-boards.greenhouse.io/atomico/jobs/8413069002", "greenhouse", "atomico", "us"),
    ("https://job-boards.eu.greenhouse.io/eqtpartners/jobs/1", "greenhouse", "eqtpartners", "eu"),
    ("https://boards.greenhouse.io/embed/job_board?for=a16z", "greenhouse", "a16z", "us"),
    ("https://jobs.lever.co/acme/123", "lever", "acme", "us"),
    ("https://jobs.eu.lever.co/acme", "lever", "acme", "eu"),
    ("https://jobs.ashbyhq.com/linear", "ashby", "linear", "us"),
    ("https://apply.workable.com/baldertoncapital/", "workable", "baldertoncapital", "us"),
    ("https://jobs.smartrecruiters.com/AcmeCo/743999", "smartrecruiters", "AcmeCo", "us"),
    ("https://creandum.recruitee.com/o/marketing-lead", "recruitee", "creandum", "us"),
    ("https://acme.jobs.personio.de/job/501", "personio", "acme", "us"),
    ("https://acme.pinpointhq.com/postings.json", "pinpoint", "acme", "us"),
])
def test_detects(url, platform, token, region):
    d = detect_ats(url)
    assert (d.platform, d.token, d.region) == (platform, token, region)


@pytest.mark.parametrize("url", ["https://example.com/careers", "", "not a url", "https://www.recruitee.com/",
                                 "https://boards.greenhouse.io/embed/job_board", "https://jobs.lever.co/"])
def test_does_not_detect(url):
    assert detect_ats(url) is None


def test_page_scan_prefers_links_and_dedupes():
    html = """<a href="/about">About</a><a href="https://jobs.lever.co/acme">Jobs</a>
    <a href="https://jobs.lever.co/acme/123">A role</a><iframe src="https://boards.greenhouse.io/embed/job_board?for=zed"></iframe>"""
    got = detect_in_page(html, "https://acme.com/")
    assert [(d.platform, d.token) for d in got] == [("lever", "acme"), ("greenhouse", "zed")]


def test_page_scan_falls_back_to_inline_urls():
    html = "<script>window.x = 'https://apply.workable.com/acme/'</script>"
    assert detect_in_page(html)[0].platform == "workable"


def test_fixture_file_is_current():
    for c in json.loads((FIX / "detect_cases.json").read_text(encoding="utf-8")):
        d = detect_ats(c["url"])
        got = None if d is None else {"platform": d.platform, "token": d.token, "region": d.region}
        assert got == c["expected"], c["url"]
