"""Fetch each employer's job board with the existing ATS adapters, score every job, store the result.

Only the adapters' public JSON/XML endpoints are used, GET only, through the same polite Fetcher
(robots.txt obeyed, one request per host at a time, cached). Employers with no board are manual-watch
and are never fetched.
"""
from __future__ import annotations

import json
import time
from dataclasses import dataclass, field
from typing import Optional

from ..ats import detect_ats
from ..ats.adapters import Adapter, with_desc_chars
from ..geo import classify_job_location
from ..http import FetchError, Fetcher
from ..models import RawJob, slugify
from ..store import Store
from .fit import access_for, score_job
from .registry import Employer, load_ai_registry
from .store import AiJob, AiStore

DESC_CHARS = 4000     # long enough to reach the "requirements" part of most postings


@dataclass
class VerifyResult:
    employer_id: str
    board: str
    ok: bool
    jobs: int = 0
    error: str = ""


@dataclass
class AiStats:
    employers: int = 0
    boards_ok: int = 0
    boards_failed: int = 0
    jobs: int = 0
    scored_ge_stretch: int = 0
    new_jobs: int = 0
    closed_jobs: int = 0
    errors: list[str] = field(default_factory=list)
    skipped_manual: list[str] = field(default_factory=list)


def to_ai_job(raw: RawJob, emp: Employer, weight: int) -> AiJob:
    geo = classify_job_location(raw.location, raw.country_hint, raw.remote_hint)
    fit = score_job(raw.title, raw.description, raw.department, ai_weight=weight)
    access, note = access_for(geo["regions"], geo["countries"], geo["remote"])
    flags = fit.flags + ([note] if access != "open" else [])
    return AiJob(
        key=f"{raw.source}:{emp.id}:{raw.external_id}", employer_id=emp.id, employer=emp.name, category=emp.category,
        source=raw.source, external_id=raw.external_id, title=raw.title, url=raw.url, location=raw.location,
        countries=geo["countries"], regions=geo["regions"], remote=geo["remote"], access=access,
        score=fit.score, band=fit.band, family=fit.family, signals=fit.signals, flags=flags,
        confidence="full-text" if raw.description else "title-only", department=raw.department,
        employment_type=raw.employment_type, posted_at=raw.posted_at)


class AiPipeline:
    def __init__(self, fetcher: Fetcher, store: Store, adapters: Optional[dict[str, Adapter]] = None):
        self.f = fetcher
        self.base = store
        self.ai = AiStore(store)
        self.adapters = adapters or with_desc_chars(DESC_CHARS)
        _, _, meta = load_ai_registry()
        self.weights = {k: v["ai_weight"] for k, v in meta["categories"].items()}

    def _fetch_board(self, board_url: str):
        det = detect_ats(board_url)
        if det is None or det.platform not in self.adapters:
            raise FetchError(board_url, "not a recognised job-board URL")
        return det, self.adapters[det.platform].fetch(det, self.f)

    def verify(self, emp: Employer) -> list[VerifyResult]:
        out = []
        for b in emp.boards:
            try:
                _, parsed = self._fetch_board(b)
                out.append(VerifyResult(emp.id, b, True, len(parsed.jobs)))
            except (FetchError, ValueError, json.JSONDecodeError) as e:
                out.append(VerifyResult(emp.id, b, False, 0, str(e)))
            except Exception as e:   # a parser bug must not stop a verify sweep
                out.append(VerifyResult(emp.id, b, False, 0, f"{type(e).__name__}: {e}"))
        return out

    def run_employer(self, emp: Employer, stats: AiStats) -> None:
        stats.employers += 1
        if not emp.boards:
            stats.skipped_manual.append(emp.id)
            return
        weight = self.weights.get(emp.category, 0)
        for b in emp.boards:
            if b in emp.failed_boards:
                continue
            try:
                det, parsed = self._fetch_board(b)
            except (FetchError, ValueError, json.JSONDecodeError) as e:
                stats.boards_failed += 1
                stats.errors.append(f"{emp.id}: {b}: {e}")
                continue
            stats.boards_ok += 1
            jobs = [to_ai_job(r, emp, weight) for r in parsed.jobs]
            new, _ = self.ai.upsert(jobs)
            stats.jobs += len(jobs)
            stats.new_jobs += new
            stats.scored_ge_stretch += sum(1 for j in jobs if j.band != "skip")
            if parsed.skipped:
                stats.errors.append(f"{emp.id}: {b}: {parsed.skipped} records skipped (shape drift?)")
            stats.closed_jobs += self.ai.close_missing(emp.id, det.platform, {j.key for j in jobs if j.source == det.platform})

    def rescore_funds(self, min_score: int = 20) -> int:
        """Score the VC-portfolio jobs already in the database. Titles and departments only (descriptions
        are not stored there), so these rows are marked title-only and need AI-flavoured titles to qualify."""
        n = 0
        batch = []
        for r in self.base.query():
            fit = score_job(r["title"], "", r["department"] or "", ai_weight=0)
            if fit.family in ("other", "non-technical") or fit.score < min_score:
                continue
            if fit.family in ("software", "data", "customer-eng"):   # without text, generic roles are noise
                continue
            access, note = access_for(r["regions"], r["countries"], r["remote"])
            batch.append(AiJob(
                key="funds:" + r["key"], employer_id="fund:" + r["company_slug"], employer=r["company"],
                category="vc-portfolio", source="funds-db", external_id=r["external_id"], title=r["title"], url=r["url"],
                location=r["location"], countries=r["countries"], regions=r["regions"], remote=bool(r["remote"]),
                access=access, score=fit.score, band=fit.band, family=fit.family, signals=fit.signals,
                flags=fit.flags + ["scored from title only"], confidence="title-only", department=r["department"] or "",
                employment_type=r["employment_type"] or "", posted_at=r["posted_at"]))
            n += 1
        self.ai.upsert(batch)
        return n
