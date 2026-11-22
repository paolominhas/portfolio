"""One adapter per applicant-tracking system.

Every adapter talks to a *public, unauthenticated* job-board endpoint that the vendor
publishes for exactly this purpose (careers-page widgets). None needs a key. Parsing is
a pure function of the response text, so it is tested against fixtures with no network.

Evidence (see README): the response shapes below follow each vendor's public documentation
as I know it. They have NOT been exercised against the live services from the build
environment. `vcjobs doctor --live` does that on your machine, and any shape drift shows up
as a parse report with skipped records, never as a crash.
"""
from __future__ import annotations

import json
import re
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field
from typing import Optional
from urllib.parse import quote

from ..htmlscan import html_to_text
from ..http import Fetcher
from ..models import RawJob
from .detect import Detection
from .jsonld import country_to_iso


@dataclass
class Parsed:
    jobs: list[RawJob] = field(default_factory=list)
    skipped: int = 0
    total_reported: Optional[int] = None   # what the source said it has, if it says


def _list(v) -> list:
    """A JSON value that should be a list; anything else (null, number, string, object) is treated as empty."""
    return v if isinstance(v, list) else []


def _s(v) -> str:
    return "" if v is None else str(v).strip()


def _iso_date_ms(ms) -> Optional[str]:
    try:
        from datetime import datetime, timezone
        return datetime.fromtimestamp(int(ms) / 1000, tz=timezone.utc).date().isoformat()
    except (TypeError, ValueError, OSError):
        return None


class Adapter:
    name = "base"
    accept = "application/json"
    desc_chars = 600   # how much of each description to keep; the AI-jobs section raises it (see with_desc_chars)

    def urls(self, det: Detection) -> list[str]:
        raise NotImplementedError

    def parse(self, text: str, det: Detection) -> Parsed:
        raise NotImplementedError

    def fetch(self, det: Detection, fetcher: Fetcher) -> Parsed:
        out = Parsed()
        for url in self.urls(det):
            r = fetcher.get(url, accept=self.accept)
            if r.status != 200:
                raise _status_error(url, r.status)
            p = self.parse(r.text, det)
            out.jobs += p.jobs
            out.skipped += p.skipped
            out.total_reported = p.total_reported
        return out


def _status_error(url, status):
    from ..http import FetchError
    return FetchError(url, f"HTTP {status}", status)


class Greenhouse(Adapter):
    name = "greenhouse"

    def urls(self, det):
        host = "boards-api.eu.greenhouse.io" if det.region == "eu" else "boards-api.greenhouse.io"
        return [f"https://{host}/v1/boards/{det.token}/jobs?content=true"]

    def parse(self, text, det):
        p = Parsed()
        data = json.loads(text)
        items = _list(data.get("jobs")) if isinstance(data, dict) else []
        if isinstance(data, dict) and isinstance(data.get("meta"), dict):
            p.total_reported = data["meta"].get("total")
        for j in items:
            try:
                depts = ", ".join(_s(d.get("name")) for d in _list(j.get("departments")) if isinstance(d, dict))
                p.jobs.append(RawJob(
                    source=self.name, external_id=_s(j["id"]), title=_s(j["title"]), url=_s(j["absolute_url"]),
                    location=_s((j.get("location") or {}).get("name")), department=depts,
                    posted_at=_s(j.get("first_published") or j.get("updated_at")) or None,
                    description=html_to_text(_s(j.get("content")), self.desc_chars)))
            except (KeyError, TypeError, AttributeError):
                p.skipped += 1
        return p


class Lever(Adapter):
    name = "lever"

    def urls(self, det):
        host = "api.eu.lever.co" if det.region == "eu" else "api.lever.co"
        return [f"https://{host}/v0/postings/{det.token}?mode=json"]

    def parse(self, text, det):
        p = Parsed()
        data = json.loads(text)
        if not isinstance(data, list):
            return p
        for j in data:
            try:
                cat = j.get("categories") or {}
                locs = cat.get("allLocations") or ([cat["location"]] if cat.get("location") else [])
                wt = _s(j.get("workplaceType")).lower()
                p.jobs.append(RawJob(
                    source=self.name, external_id=_s(j["id"]), title=_s(j["text"]), url=_s(j["hostedUrl"]),
                    location=" / ".join(_s(x) for x in locs), country_hint=(_s(j.get("country")) or None),
                    remote_hint=True if wt == "remote" else None,
                    department=_s(cat.get("department") or cat.get("team")), employment_type=_s(cat.get("commitment")),
                    posted_at=_iso_date_ms(j.get("createdAt")), description=_s(j.get("descriptionPlain"))[:self.desc_chars]))
            except (KeyError, TypeError, AttributeError):
                p.skipped += 1
        return p


class Ashby(Adapter):
    name = "ashby"

    def urls(self, det):
        return [f"https://api.ashbyhq.com/posting-api/job-board/{quote(det.token)}?includeCompensation=false"]

    def parse(self, text, det):
        p = Parsed()
        data = json.loads(text)
        for j in (_list(data.get("jobs")) if isinstance(data, dict) else []):
            try:
                if j.get("isListed") is False:
                    continue
                addr = ((j.get("address") or {}).get("postalAddress")) or {}
                locs = [_s(j.get("location"))] + [_s(x.get("location")) for x in _list(j.get("secondaryLocations")) if isinstance(x, dict)]
                p.jobs.append(RawJob(
                    source=self.name, external_id=_s(j["id"]), title=_s(j["title"]), url=_s(j.get("jobUrl") or j.get("applyUrl")),
                    location=" / ".join(x for x in locs if x), country_hint=country_to_iso(addr.get("addressCountry")),
                    remote_hint=True if j.get("isRemote") else None, department=_s(j.get("department") or j.get("team")),
                    employment_type=_s(j.get("employmentType")), posted_at=_s(j.get("publishedAt")) or None,
                    description=_s(j.get("descriptionPlain"))[:self.desc_chars]))
            except (KeyError, TypeError, AttributeError):
                p.skipped += 1
        return p


class Workable(Adapter):
    name = "workable"

    def urls(self, det):
        return [f"https://apply.workable.com/api/v1/widget/accounts/{det.token}?details=true"]

    def parse(self, text, det):
        p = Parsed()
        data = json.loads(text)
        for j in (_list(data.get("jobs")) if isinstance(data, dict) else []):
            try:
                locs = _list(j.get("locations"))
                code = _s(locs[0].get("countryCode")) if locs and isinstance(locs[0], dict) else ""
                iso = code.upper() if len(code) == 2 else country_to_iso(j.get("country"))
                label = ", ".join(x for x in (_s(j.get("city")), _s(j.get("state")), _s(j.get("country"))) if x)
                p.jobs.append(RawJob(
                    source=self.name, external_id=_s(j.get("shortcode") or j.get("code")), title=_s(j["title"]),
                    url=_s(j.get("url") or j.get("shortlink")), location=label, country_hint=iso,
                    remote_hint=True if j.get("telecommuting") else None, department=_s(j.get("department")),
                    employment_type=_s(j.get("employment_type")), posted_at=_s(j.get("published_on") or j.get("created_at")) or None,
                    description=html_to_text(_s(j.get("description")), self.desc_chars)))
            except (KeyError, TypeError, AttributeError):
                p.skipped += 1
        return p


class SmartRecruiters(Adapter):
    name = "smartrecruiters"
    PAGE = 100

    def urls(self, det):
        return [f"https://api.smartrecruiters.com/v1/companies/{det.token}/postings?limit={self.PAGE}&offset=0"]

    def fetch(self, det, fetcher):
        out, offset = Parsed(), 0
        while True:
            url = f"https://api.smartrecruiters.com/v1/companies/{det.token}/postings?limit={self.PAGE}&offset={offset}"
            r = fetcher.get(url, accept=self.accept)
            if r.status != 200:
                raise _status_error(url, r.status)
            p = self.parse(r.text, det)
            out.jobs += p.jobs
            out.skipped += p.skipped
            out.total_reported = p.total_reported
            n_items = p.skipped + len(p.jobs)
            offset += self.PAGE
            if n_items == 0 or (p.total_reported is not None and offset >= p.total_reported) or offset > 5000:
                break
        return out

    def parse(self, text, det):
        p = Parsed()
        data = json.loads(text)
        if isinstance(data, dict):
            p.total_reported = data.get("totalFound")
        for j in (_list(data.get("content")) if isinstance(data, dict) else []):
            try:
                loc = j.get("location") or {}
                iso = _s(loc.get("country")).upper() or None
                ident = _s((j.get("company") or {}).get("identifier")) or det.token
                label = _s(loc.get("fullLocation")) or ", ".join(x for x in (_s(loc.get("city")), _s(loc.get("region")), _s(loc.get("country")).upper()) if x)
                p.jobs.append(RawJob(
                    source=self.name, external_id=_s(j["id"]), title=_s(j["name"]),
                    url=f"https://jobs.smartrecruiters.com/{ident}/{_s(j['id'])}", location=label,
                    country_hint=iso if iso and len(iso) == 2 else None, remote_hint=True if loc.get("remote") else None,
                    department=_s((j.get("department") or {}).get("label")),
                    employment_type=_s((j.get("typeOfEmployment") or {}).get("label")), posted_at=_s(j.get("releasedDate")) or None))
            except (KeyError, TypeError, AttributeError):
                p.skipped += 1
        return p


class Recruitee(Adapter):
    name = "recruitee"

    def urls(self, det):
        return [f"https://{det.token}.recruitee.com/api/offers/"]

    def parse(self, text, det):
        p = Parsed()
        data = json.loads(text)
        for j in (_list(data.get("offers")) if isinstance(data, dict) else []):
            try:
                if j.get("status") not in (None, "published"):
                    continue
                code = _s(j.get("country_code")).upper()
                p.jobs.append(RawJob(
                    source=self.name, external_id=_s(j["id"]), title=_s(j["title"]), url=_s(j.get("careers_url")),
                    location=_s(j.get("location")) or ", ".join(x for x in (_s(j.get("city")), _s(j.get("country"))) if x),
                    country_hint=code if len(code) == 2 else None, remote_hint=True if j.get("remote") else None,
                    department=_s(j.get("department")), employment_type=_s(j.get("employment_type_code")),
                    posted_at=_s(j.get("published_at") or j.get("created_at")) or None,
                    description=html_to_text(_s(j.get("description")), self.desc_chars)))
            except (KeyError, TypeError, AttributeError):
                p.skipped += 1
        return p


class Personio(Adapter):
    name = "personio"
    accept = "application/xml"

    def urls(self, det):
        return [f"https://{det.token}.jobs.personio.de/xml?language=en"]

    def parse(self, text, det):
        p = Parsed()
        root = ET.fromstring(text)
        for pos in root.iter("position"):
            try:
                pid = _s(pos.findtext("id"))
                name = _s(pos.findtext("name"))
                if not pid or not name:
                    p.skipped += 1
                    continue
                desc = " ".join(_s(v.text) for v in pos.iter("value"))
                p.jobs.append(RawJob(
                    source=self.name, external_id=pid, title=name,
                    url=f"https://{det.token}.jobs.personio.de/job/{pid}", location=_s(pos.findtext("office")),
                    department=_s(pos.findtext("department")), employment_type=_s(pos.findtext("employmentType")),
                    posted_at=_s(pos.findtext("createdAt")) or None, description=html_to_text(desc, self.desc_chars)))
            except (AttributeError, TypeError):
                p.skipped += 1
        return p


class Pinpoint(Adapter):
    name = "pinpoint"

    def urls(self, det):
        return [f"https://{det.token}.pinpointhq.com/postings.json"]

    def parse(self, text, det):
        p = Parsed()
        data = json.loads(text)
        for j in (_list(data.get("data")) if isinstance(data, dict) else []):
            try:
                loc = j.get("location") or {}
                label = _s(loc.get("name")) or ", ".join(x for x in (_s(loc.get("city")), _s(loc.get("province"))) if x)
                wp = _s(j.get("workplace_type")).lower()
                p.jobs.append(RawJob(
                    source=self.name, external_id=_s(j["id"]), title=_s(j["title"]), url=_s(j.get("url")),
                    location=label, remote_hint=True if wp == "remote" else None,
                    department=_s((j.get("department") or {}).get("name")) if isinstance(j.get("department"), dict) else _s(j.get("department")),
                    employment_type=_s(j.get("employment_type_text"))))
            except (KeyError, TypeError, AttributeError):
                p.skipped += 1
        return p


ADAPTERS: dict[str, Adapter] = {a.name: a for a in (
    Greenhouse(), Lever(), Ashby(), Workable(), SmartRecruiters(), Recruitee(), Personio(), Pinpoint())}


def get_adapter(name: str) -> Optional[Adapter]:
    return ADAPTERS.get(name)


def with_desc_chars(n: int) -> dict[str, Adapter]:
    """Copies of every adapter that keep `n` characters of each description (the funds pipeline keeps 600)."""
    import copy
    out = {}
    for k, a in ADAPTERS.items():
        c = copy.copy(a)
        c.desc_chars = n
        out[k] = c
    return out
