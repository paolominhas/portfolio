import json

from conftest import FIX
from vcjobs.robots import Robots, parse

UA = "vcjobs/0.1 (+https://example.org)"


def test_longest_match_and_allow_wins_ties():
    r = parse("User-agent: *\nDisallow: /private/\nAllow: /private/open\n")
    assert not r.allowed(UA, "https://x.com/private/a")
    assert r.allowed(UA, "https://x.com/private/open/x")
    both = parse("User-agent: *\nDisallow: /\nAllow: /\n")
    assert both.allowed(UA, "https://x.com/anything")


def test_specific_group_beats_star():
    r = parse("User-agent: vcjobs\nDisallow: /nope\n\nUser-agent: *\nDisallow: /\n")
    assert r.allowed(UA, "https://x.com/ok") and not r.allowed(UA, "https://x.com/nope/a")
    assert not r.allowed("otherbot/1", "https://x.com/ok")


def test_wildcards_and_end_anchor():
    r = parse("User-agent: *\nDisallow: /*.json$\n")
    assert not r.allowed(UA, "https://x.com/a.json")
    assert r.allowed(UA, "https://x.com/a.jsonx")


def test_empty_disallow_allows_everything():
    assert parse("User-agent: *\nDisallow:\n").allowed(UA, "https://x.com/x")


def test_status_rules():
    assert Robots.from_status(404).allowed(UA, "https://x.com/x")          # no robots.txt: allowed
    assert not Robots.from_status(503).allowed(UA, "https://x.com/x")      # server error: assume closed
    assert not Robots.from_status(None).allowed(UA, "https://x.com/x")     # unreachable: assume closed


def test_crawl_delay():
    assert parse("User-agent: *\nCrawl-delay: 5\n").crawl_delay(UA) == 5.0


def test_fixture_file_is_current():
    for block in json.loads((FIX / "robots_cases.json").read_text(encoding="utf-8")):
        r = parse(block["robots"])
        for c in block["cases"]:
            assert r.allowed(block["agent"], c["url"]) == c["allowed"], (block["robots"], c["url"])
        assert r.crawl_delay(block["agent"]) == block["crawl_delay"]
