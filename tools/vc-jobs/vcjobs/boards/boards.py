"""VC portfolio job boards (Getro-style and Consider-style) read the polite way.

Two facts shape this module.

1. A board is an index, not a source. Its job pages repeat what each company's own
   applicant-tracking system holds. So we list the board's *companies* (from its
   sitemap), then go to each company's ATS. A board with 18,000 jobs and 700
   companies costs hundreds of requests, not tens of thousands.
2. We do not use the private, token-protected search APIs boards run on. Only public
   pages: robots.txt, sitemap.xml, the company page and (when needed) schema.org
   JobPosting JSON-LD on job pages.

URL shapes below are what the boards seen in research use. They are matched by path
shape, so a board on a custom domain is recognised without a hard-coded host list.
"""
from __future__ import annotations

import re
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field
from typing import Iterable, Optional
from urllib.parse import urljoin, urlsplit

from ..ats.detect import Detection, detect_in_page
from ..htmlscan import Page, scan
from ..http import FetchError, Fetcher, RobotsDisallowed

SHAPES = {
    "getro": {
        "job": re.compile(r"^/companies/(?P<company>[^/]+)/jobs/(?P<id>\d+)(?:-[^/?#]*)?/?$"),
        "company": re.compile(r"^/companies/(?P<company>[^/]+)/?$"),
    },
    "consider": {
        "job": re.compile(r"^/jobs/(?P<company>[^/]+)/(?P<id>[^/]+?)--(?P<slug>[^/?#]*)/?$"),
        "company": re.compile(r"^/(?:jobs|companies)/(?P<company>(?!jobs$|companies$)[^/]+)/?$"),
    },
}
VENDOR_MARKERS = {"getro": re.compile(r"getro\.com|getro-board|Powered by Getro", re.I),
                  "consider": re.compile(r"consider\.com|Powered by Consider", re.I)}


@dataclass
class BoardInfo:
    url: str
    platform: str = "unknown"
    basis: str = "none"            # vendor | shape | none
    sitemaps: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)


@dataclass
class BoardCompany:
    slug: str
    page_url: str
    name: str = ""


def _path(u: str) -> str:
    return urlsplit(u).path


def platform_shape(urls: Iterable[str]) -> tuple[str, int]:
    """Which board platform do these URL paths look like? Needs at least 3 matching URLs."""
    counts = {k: 0 for k in SHAPES}
    for u in urls:
        p = _path(u)
        for k, rx in SHAPES.items():
            if rx["job"].match(p) or (k == "getro" and rx["company"].match(p)):
                counts[k] += 1
    best = max(counts, key=lambda k: counts[k])
    return (best, counts[best]) if counts[best] >= 3 and sorted(counts.values())[-1] > sorted(counts.values())[-2] else ("unknown", 0)


def parse_sitemap(xml_text: str) -> tuple[list[str], list[str]]:
    """Return (page urls, child sitemap urls). Tolerant of namespaces; ignores anything else."""
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return [], []
    pages, children = [], []
    for el in root.iter():
        tag = el.tag.rsplit("}", 1)[-1]
        if tag == "loc" and el.text:
            parent_is_sitemap = False
            # <sitemap><loc> vs <url><loc>: look at the root tag
            parent_is_sitemap = root.tag.rsplit("}", 1)[-1] == "sitemapindex"
            (children if parent_is_sitemap else pages).append(el.text.strip())
    return pages, children


def _origin(u: str) -> str:
    p = urlsplit(u)
    return f"{p.scheme}://{p.netloc}"


def probe_board(url: str, fetcher: Fetcher) -> BoardInfo:
    """Open the board's front page and robots.txt; decide what platform it looks like."""
    info = BoardInfo(url=url)
    try:
        r = fetcher.get(url)
    except FetchError as e:
        info.notes.append(f"front page not read: {e.reason}")
        return info
    if r.status != 200:
        info.notes.append(f"front page returned HTTP {r.status}")
        return info
    page = scan(r.text, r.url)
    for k, rx in VENDOR_MARKERS.items():
        if rx.search(r.text):
            info.platform, info.basis = k, "vendor"
            break
    shape, n = platform_shape([h for h, _ in page.links])
    if info.platform == "unknown" and shape != "unknown":
        info.platform, info.basis = shape, "shape"
    elif info.platform != "unknown" and shape not in ("unknown", info.platform):
        info.notes.append(f"vendor marker says {info.platform} but link paths look like {shape}")
    origin = _origin(r.url)
    info.sitemaps += fetcher.sitemaps_for(origin + "/")
    if not info.sitemaps:
        info.sitemaps.append(origin + "/sitemap.xml")
    if info.platform == "unknown":
        info.notes.append("platform not recognised; companies will be read from front-page links only")
    return info


def list_companies(info: BoardInfo, fetcher: Fetcher, max_urls: int = 60_000) -> list[BoardCompany]:
    """Company pages from the sitemap (preferred) or from links on the front page."""
    found: dict[str, BoardCompany] = {}
    shapes = [SHAPES[info.platform]] if info.platform in SHAPES else list(SHAPES.values())
    queue, seen, n = list(info.sitemaps), set(), 0
    depth = {u: 0 for u in queue}
    while queue and n < max_urls:
        sm = queue.pop(0)
        if sm in seen or depth[sm] > 2:
            continue
        seen.add(sm)
        try:
            r = fetcher.get(sm, accept="application/xml,text/xml")
        except FetchError:
            continue
        if r.status != 200:
            continue
        pages, children = parse_sitemap(r.text)
        for c in children:
            depth[c] = depth[sm] + 1
            queue.append(c)
        for u in pages:
            n += 1
            for sh in shapes:
                m = sh["company"].match(_path(u))
                if m and m.group("company") not in found:
                    found[m.group("company")] = BoardCompany(slug=m.group("company"), page_url=u)
                    break
    if not found:                       # no usable sitemap: fall back to links on the front page
        try:
            r = fetcher.get(info.url)
            for href, text in scan(r.text, r.url).links:
                for sh in shapes:
                    m = sh["company"].match(_path(href))
                    if m and m.group("company") not in found and _origin(href) == _origin(info.url):
                        found[m.group("company")] = BoardCompany(slug=m.group("company"), page_url=href, name=text)
                        break
        except FetchError:
            pass
    return sorted(found.values(), key=lambda c: c.slug)


@dataclass
class CompanyDetails:
    detections: list[Detection]
    page: Page
    job_urls: list[str]
    websites: list[str]


def company_details(c: BoardCompany, info: BoardInfo, fetcher: Fetcher) -> Optional[CompanyDetails]:
    """Read one company page on the board: any ATS link on it, its job-page URLs, and its website."""
    from .discover import website_candidates
    try:
        r = fetcher.get(c.page_url)
    except RobotsDisallowed:
        raise                      # reported by the pipeline as a robots refusal, not a mystery failure
    except FetchError:
        return None
    if r.status != 200:
        return None
    page = scan(r.text, r.url)
    shapes = [SHAPES[info.platform]] if info.platform in SHAPES else list(SHAPES.values())
    jobs = []
    for href, _ in page.links:
        if any(sh["job"].match(_path(href)) for sh in shapes):
            jobs.append(href)
    return CompanyDetails(
        detections=detect_in_page(r.text, r.url), page=page, job_urls=sorted(set(jobs)),
        websites=website_candidates(page, urlsplit(r.url).netloc))
