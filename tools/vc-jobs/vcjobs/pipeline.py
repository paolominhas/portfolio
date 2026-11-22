"""The stages, in order. Each stage is a plain function over plain data so it can be tested alone.

  fund -> board (probe) -> companies (sitemap) -> per company: source (ATS | JSON-LD | AI) -> jobs
       -> normalise (region, function, seniority) -> store

Company-first: the board is read only to learn which companies exist and where each company's
real job list lives. See boards/boards.py for why.
"""
from __future__ import annotations

import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from typing import Optional
from urllib.parse import urlsplit

from .ats import ADAPTERS, Detection, detect_ats, detect_in_page
from .ats.jsonld import postings_from_page
from .boards import BoardCompany, BoardInfo, careers_candidates, company_details, list_companies, probe_board
from .classify import classify_title
from .geo import classify_job_location
from .htmlscan import scan
from .http import FetchError, Fetcher, RobotsDisallowed
from .llm import AI, BudgetExceeded
from .models import Fund, Job, RawJob, dedupe_key, job_key, slugify
from .store import Store


@dataclass
class Resolution:
    via: str                                  # board-link | job-page | careers-page | jsonld | llm | none
    detection: Optional[Detection] = None
    jobs: list[RawJob] = field(default_factory=list)
    website: Optional[str] = None
    note: str = ""


@dataclass
class Stats:
    funds: int = 0
    companies: int = 0
    resolved: int = 0
    jobs: int = 0
    new_jobs: int = 0
    closed_jobs: int = 0
    errors: list[str] = field(default_factory=list)
    unresolved: list[str] = field(default_factory=list)
    by_platform: dict[str, int] = field(default_factory=dict)


def normalise(raw: RawJob, company: str, slug: str, fund_ids: list[str]) -> Job:
    geo = classify_job_location(raw.location, raw.country_hint, raw.remote_hint)
    t = classify_title(raw.title)
    return Job(
        key=job_key(raw.source, slug, raw.external_id), company=company, company_slug=slug, fund_ids=fund_ids,
        source=raw.source, external_id=raw.external_id, title=raw.title, url=raw.url, location=raw.location,
        countries=geo["countries"], regions=geo["regions"], remote=geo["remote"], geo_confidence=geo["confidence"],
        department=raw.department, employment_type=raw.employment_type, posted_at=raw.posted_at,
        function=t["function"], seniority=t["seniority"], early_career=t["early_career"])


class Pipeline:
    def __init__(self, fetcher: Fetcher, store: Store, ai: Optional[AI] = None, workers: int = 4,
                 job_pages_per_company: int = 8):
        self.f, self.store, self.ai, self.workers = fetcher, store, ai, workers
        self.job_pages = job_pages_per_company

    # -- stage: where does this company list its jobs? -------------------------------------------
    def resolve(self, c: BoardCompany, info: BoardInfo) -> Resolution:
        d = company_details(c, info, self.f)
        if d is None:
            return Resolution("none", note="company page not readable")
        if d.detections:
            return Resolution("board-link", d.detections[0], website=d.websites[0] if d.websites else None)
        for u in d.job_urls[:3]:                                # the apply link on a job page usually names the ATS
            try:
                r = self.f.get(u)
            except FetchError:
                continue
            found = detect_in_page(r.text, r.url)
            if found:
                return Resolution("job-page", found[0], website=d.websites[0] if d.websites else None)
        site = d.websites[0] if d.websites else None
        if site:
            res = self._from_website(site, c.slug)
            if res:
                return res
        if d.job_urls:                                          # last resort: the board's own job pages (JSON-LD)
            jobs = []
            for u in d.job_urls[: self.job_pages]:
                try:
                    r = self.f.get(u)
                except FetchError:
                    continue
                jobs += postings_from_page(scan(r.text, r.url), r.url)
            if jobs:
                return Resolution("jsonld", jobs=jobs, website=site, note="from board job pages")
        return Resolution("none", website=site, note="no ATS, JSON-LD or website found")

    def _from_website(self, site: str, slug: str) -> Optional[Resolution]:
        try:
            home = self.f.get(site)
        except FetchError:
            return None
        hp = scan(home.text, home.url)
        for href in careers_candidates(hp):
            det = detect_ats(href)
            if det:
                return Resolution("careers-page", det, website=site)
            try:
                r = self.f.get(href)
            except FetchError:
                continue
            found = detect_in_page(r.text, r.url)
            if found:
                return Resolution("careers-page", found[0], website=site)
            page = scan(r.text, r.url)
            jobs = postings_from_page(page, r.url)
            if jobs:
                return Resolution("jsonld", jobs=jobs, website=site)
            if self.ai:
                try:
                    jobs = self.ai.extract_jobs(page, r.url, slug)
                except BudgetExceeded:
                    return None
                if jobs:
                    return Resolution("llm", jobs=jobs, website=site, note="AI-extracted, validated against the page")
        return None

    # -- stage: fetch jobs -----------------------------------------------------------------------
    def fetch_jobs(self, res: Resolution) -> tuple[list[RawJob], int]:
        if res.detection:
            adapter = ADAPTERS.get(res.detection.platform)
            if not adapter:
                return [], 0
            parsed = adapter.fetch(res.detection, self.f)
            return parsed.jobs, parsed.skipped
        return res.jobs, 0

    def process_company(self, c: BoardCompany, info: BoardInfo) -> tuple[BoardCompany, Resolution, list[RawJob], Optional[str]]:
        try:
            res = self.resolve(c, info)
            raw, _skipped = self.fetch_jobs(res)
            return c, res, raw, None
        except RobotsDisallowed as e:
            return c, Resolution("none"), [], f"robots: {e.url}"
        except (FetchError, ValueError, ET.ParseError) as e:
            return c, Resolution("none"), [], str(e)

    # -- one fund ----------------------------------------------------------------------------------
    def run_fund(self, fund: Fund, board_url: Optional[str] = None, max_companies: Optional[int] = None,
                 stats: Optional[Stats] = None) -> Stats:
        stats = stats or Stats()
        stats.funds += 1
        url = board_url or fund.board_url
        if not url:
            stats.errors.append(f"{fund.id}: no board address; run `vcjobs probe {fund.id}`")
            return stats
        info = probe_board(url, self.f)
        if info.platform == "unknown" and fund.board_platform != "unknown":
            info.platform = fund.board_platform
        companies = list_companies(info, self.f)
        if max_companies:
            companies = companies[:max_companies]
        stats.companies += len(companies)
        with ThreadPoolExecutor(max_workers=self.workers) as ex:
            results = list(ex.map(lambda c: self.process_company(c, info), companies))
        now = time.time()
        for c, res, raw, err in results:
            det = res.detection
            if err:
                stats.errors.append(f"{fund.id}/{c.slug}: {err}")
            jslug = det.token.lower() if det else c.slug      # one canonical company id per ATS board, across funds
            jobs = [normalise(r, c.name or c.slug, jslug, [fund.id]) for r in raw]
            dk = {j.key: dedupe_key(j.company, j.title, j.location) for j in jobs}
            if self.ai:
                self._ai_locations(jobs)
            new, _ = self.store.upsert_jobs(jobs, dk, now)
            if not err and (res.detection or res.via in ("jsonld", "llm")):
                src = res.detection.platform if res.detection else jobs[0].source if jobs else res.via
                stats.closed_jobs += self.store.close_missing(jslug, src, {j.key for j in jobs}, now)
            stats.jobs += len(jobs)
            stats.new_jobs += new
            if res.via != "none":
                stats.resolved += 1
                plat = det.platform if det else res.via
                stats.by_platform[plat] = stats.by_platform.get(plat, 0) + 1
            else:
                stats.unresolved.append(f"{fund.id}/{c.slug}")
            self.store.save_company(
                slug=c.slug, fund_id=fund.id, name=c.name or c.slug, website=res.website,
                ats_platform=det.platform if det else None, ats_token=det.token if det else None,
                ats_region=det.region if det else None, resolved_via=res.via, jobs_found=len(jobs),
                status=err or res.note or "ok")
        return stats

    def run_own_careers(self, fund: Fund, stats: Optional[Stats] = None) -> Stats:
        """The fund's own hiring (analyst, associate, platform roles). Not its portfolio."""
        stats = stats or Stats()
        for u in fund.own_ats:
            det = detect_ats(u)
            if not det:
                stats.errors.append(f"{fund.id}: own careers URL not recognised: {u}")
                continue
            try:
                parsed = ADAPTERS[det.platform].fetch(det, self.f)
            except (FetchError, ValueError, ET.ParseError) as e:
                stats.errors.append(f"{fund.id}/own: {e}")
                continue
            slug = f"{fund.id}-own"
            jobs = [normalise(r, fund.name, slug, [fund.id]) for r in parsed.jobs]
            self.store.upsert_jobs(jobs, {j.key: dedupe_key(j.company, j.title, j.location) for j in jobs})
            stats.jobs += len(jobs)
            stats.resolved += 1
            stats.by_platform[det.platform] = stats.by_platform.get(det.platform, 0) + 1
        return stats

    def _ai_locations(self, jobs: list[Job]):
        weak = [j for j in jobs if j.geo_confidence == "low" and j.location and not j.regions]
        try:
            fixes = self.ai.resolve_locations([j.location for j in weak])
        except BudgetExceeded:
            return
        for j in weak:
            fx = fixes.get(j.location)
            if fx:
                j.countries, j.regions, j.geo_confidence = [fx["country"]], [fx["region"]], "ai"
