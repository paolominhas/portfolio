"""Find a company's careers page and website from pages we already have. Rule-based, no network."""
from __future__ import annotations

import re
from urllib.parse import urlsplit

from ..ats.detect import detect_ats
from ..htmlscan import Page

CAREERS_TEXT = re.compile(r"\b(careers?|jobs?|join (?:us|our team)|work with us|we(?:'|’)?re hiring|open (?:roles|positions)|vacancies|hiring)\b", re.I)
CAREERS_PATH = re.compile(r"/(careers?|jobs?|join(?:-us)?|work-with-us|vacancies|open-positions|about/careers|company/careers)(?:/|$|\?)", re.I)
SOCIAL = {"linkedin.com", "twitter.com", "x.com", "facebook.com", "instagram.com", "youtube.com", "github.com",
          "crunchbase.com", "medium.com", "tiktok.com", "wikipedia.org", "glassdoor.com", "angel.co", "wellfound.com",
          "apple.com", "play.google.com", "itunes.apple.com", "g.co", "google.com", "bit.ly", "t.co"}


def _reg_domain(host: str) -> str:
    parts = host.lower().split(".")
    if len(parts) >= 3 and parts[-2] in ("co", "org", "ac", "gov", "com") and len(parts[-1]) == 2:
        return ".".join(parts[-3:])
    return ".".join(parts[-2:])


def website_candidates(page: Page, own_host: str) -> list[str]:
    """External links on a board's company page that look like the company's own site, best first."""
    own = _reg_domain(own_host)
    seen, out = set(), []
    for href, text in page.links:
        p = urlsplit(href)
        if p.scheme not in ("http", "https") or not p.netloc:
            continue
        dom = _reg_domain(p.netloc)
        if dom == own or dom in SOCIAL or detect_ats(href):
            continue
        root = f"{p.scheme}://{p.netloc}/"
        if dom in seen:
            continue
        seen.add(dom)
        score = 2 if re.search(r"\b(website|visit|home|site)\b", text, re.I) else 1
        out.append((score, root))
    out.sort(key=lambda x: -x[0])
    return [u for _, u in out]


def careers_candidates(page: Page, limit: int = 4) -> list[str]:
    """Links on a company's own site that probably lead to its jobs, best first.
    ATS links win outright: they are the destination we are looking for."""
    ats, scored = [], {}
    for href, text in page.links:
        if detect_ats(href):
            ats.append(href)
            continue
        p = urlsplit(href)
        s = 0
        if CAREERS_TEXT.search(text or ""):
            s += 2
        if CAREERS_PATH.search(p.path + ("?" + p.query if p.query else "")):
            s += 2
        if s:
            scored[href] = max(scored.get(href, 0), s)
    ranked = sorted(scored, key=lambda u: (-scored[u], len(u)))
    return (ats + ranked)[:limit]
