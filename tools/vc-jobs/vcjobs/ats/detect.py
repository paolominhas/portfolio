"""Spot an applicant-tracking system from a URL or a page.

Pure functions, no network. Each rule is a regex over a URL; the first capture group
(or the named group `token`) is the company's identifier on that platform. The
TypeScript twin in src/lib/vc-jobs/ats.ts uses the same table and is checked against
tests/fixtures/detect_cases.json.
"""
from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Iterable, Optional
from urllib.parse import unquote

from ..htmlscan import scan

# (platform, region, regex). Region is "eu" for hosts that exist only for EU data residency.
RULES: list[tuple[str, str, str]] = [
    ("greenhouse", "eu", r"(?:job-boards|boards)\.eu\.greenhouse\.io/(?:embed/job_board\?for=)?(?P<token>[A-Za-z0-9_%.-]+)"),
    ("greenhouse", "us", r"(?:job-boards|boards)\.greenhouse\.io/(?:embed/job_board(?:/js)?\?for=)?(?P<token>[A-Za-z0-9_%.-]+)"),
    ("greenhouse", "us", r"boards-api\.greenhouse\.io/v1/boards/(?P<token>[A-Za-z0-9_%.-]+)"),
    ("lever", "eu", r"(?:jobs|api)\.eu\.lever\.co/(?:v0/postings/)?(?P<token>[A-Za-z0-9_.-]+)"),
    ("lever", "us", r"(?:jobs|api)\.lever\.co/(?:v0/postings/)?(?P<token>[A-Za-z0-9_.-]+)"),
    ("ashby", "us", r"jobs\.ashbyhq\.com/(?P<token>[A-Za-z0-9_.%-]+)"),
    ("ashby", "us", r"api\.ashbyhq\.com/posting-api/job-board/(?P<token>[A-Za-z0-9_.%-]+)"),
    ("workable", "us", r"apply\.workable\.com/(?:api/v\d/(?:widget/)?accounts/)?(?P<token>[A-Za-z0-9_-]+)"),
    ("workable", "us", r"(?P<token>[A-Za-z0-9-]+)\.workable\.com"),
    ("smartrecruiters", "us", r"(?:jobs|careers)\.smartrecruiters\.com/(?P<token>[A-Za-z0-9_-]+)"),
    ("smartrecruiters", "us", r"api\.smartrecruiters\.com/v1/companies/(?P<token>[A-Za-z0-9_-]+)"),
    ("recruitee", "us", r"(?P<token>[a-z0-9-]+)\.recruitee\.com"),
    ("personio", "us", r"(?P<token>[a-z0-9-]+)\.jobs\.personio\.(?:de|com)"),
    ("pinpoint", "us", r"(?P<token>[a-z0-9-]+)\.pinpointhq\.com"),
]

# Path-like or host-like words that look like tokens but are not.
NOT_TOKENS = {
    "greenhouse": {"embed", "jobs", "v1", "api", "boards", "js", "www"},
    "lever": {"v0", "postings", "jobs", "www"},
    "ashby": {"api", "posting-api", "www"},
    "workable": {"api", "www", "apply", "careers", "help", "resources"},
    "smartrecruiters": {"www", "api", "careers", "jobs", "v1"},
    "recruitee": {"www", "api", "careers", "support", "app", "help", "docs", "blog", "status"},
    "personio": {"www", "api", "developer"},
    "pinpoint": {"www", "api", "help", "support", "developers", "app"},
}


@dataclass(frozen=True)
class Detection:
    platform: str
    token: str
    region: str            # "us" | "eu"
    seen_in: str           # the URL the match was found in

    def key(self):
        return (self.platform, self.token.lower())


_COMPILED = [(p, r, re.compile(rx, re.I)) for p, r, rx in RULES]


def detect_ats(url: str) -> Optional[Detection]:
    """Detect from a single URL. EU hosts are tested before US hosts so eu wins."""
    u = unquote(url or "").strip()
    if not u:
        return None
    for platform, region, rx in _COMPILED:
        m = rx.search(u)
        if not m:
            continue
        token = m.group("token")
        if token.lower() in NOT_TOKENS.get(platform, set()):
            continue
        return Detection(platform, token, region, url)
    return None


def detect_in_urls(urls: Iterable[str]) -> list[Detection]:
    seen, out = set(), []
    for u in urls:
        d = detect_ats(u)
        if d and d.key() not in seen:
            seen.add(d.key())
            out.append(d)
    return out


def detect_in_page(html_text: str, base_url: str = "") -> list[Detection]:
    """Look through links, scripts and iframes, then raw text (inline embeds), in that order."""
    page = scan(html_text, base_url)
    urls = [h for h, _ in page.links] + page.sources
    found = detect_in_urls(urls)
    if not found:
        raw_urls = re.findall(r"https?://[^\s\"'<>\\]+", html_text or "")
        found = detect_in_urls(raw_urls)
    return found
