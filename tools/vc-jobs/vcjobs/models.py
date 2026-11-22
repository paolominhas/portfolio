"""Plain data types shared by every stage. No behaviour beyond small helpers."""
from __future__ import annotations

import hashlib
import re
from dataclasses import asdict, dataclass, field
from typing import Optional

REGIONS = ("UK", "US", "EU", "EUROPE_OTHER", "OTHER")


@dataclass
class Fund:
    id: str
    name: str
    domain: str
    base: list[str]                 # editorial: where the fund is mainly based (UK / US / EU / OTHER)
    board_url: Optional[str] = None  # portfolio job board, if one was seen
    board_platform: str = "unknown"  # getro | consider | custom | unknown
    platform_basis: str = "none"     # shape | vendor | none (see README: evidence levels)
    evidence: str = "candidate"      # seen | named | candidate
    evidence_note: str = ""
    own_ats: list[str] = field(default_factory=list)  # the fund's OWN careers pages (not portfolio)
    probe_hosts: list[str] = field(default_factory=list)


@dataclass
class Company:
    name: str
    slug: str = ""
    website: Optional[str] = None
    board_company_url: Optional[str] = None
    fund_ids: list[str] = field(default_factory=list)


@dataclass
class RawJob:
    """What an adapter returns. Adapters do not guess regions; they pass on what the source said."""
    source: str                      # greenhouse | lever | ashby | workable | smartrecruiters | recruitee | personio | pinpoint | jsonld | llm
    external_id: str
    title: str
    url: str
    location: str = ""
    country_hint: Optional[str] = None   # ISO-3166 alpha-2, only if the source gave a structured country
    remote_hint: Optional[bool] = None
    department: str = ""
    employment_type: str = ""
    posted_at: Optional[str] = None      # ISO 8601 date or datetime as given by the source
    description: str = ""                # plain text, truncated by the adapter


@dataclass
class Job:
    """A RawJob plus company context plus our classification. This is what gets stored."""
    key: str
    company: str
    company_slug: str
    fund_ids: list[str]
    source: str
    external_id: str
    title: str
    url: str
    location: str
    countries: list[str]
    regions: list[str]
    remote: bool
    geo_confidence: str
    department: str = ""
    employment_type: str = ""
    posted_at: Optional[str] = None
    function: str = "other"
    seniority: str = "unspecified"
    early_career: bool = False

    def as_dict(self) -> dict:
        return asdict(self)


def job_key(source: str, company_slug: str, external_id: str) -> str:
    return f"{source}:{company_slug}:{external_id}"


def dedupe_key(company: str, title: str, location: str) -> str:
    """Cross-source duplicate key: same company, same title, same place."""
    def n(s: str) -> str:
        return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()
    return hashlib.sha1(f"{n(company)}|{n(title)}|{n(location)}".encode()).hexdigest()[:16]


def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", (s or "").lower()).strip("-")
