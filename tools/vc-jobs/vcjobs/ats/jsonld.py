"""schema.org JobPosting (JSON-LD) -> RawJob. The one format every ATS and most boards emit
because Google for Jobs asks for it. Used for custom career pages and for board job pages."""
from __future__ import annotations

from typing import Any, Iterable, Optional

from ..geo import _alias_map, load_gazetteer, norm
from ..htmlscan import Page, html_to_text
from ..models import RawJob


def _walk(doc: Any) -> Iterable[dict]:
    if isinstance(doc, list):
        for d in doc:
            yield from _walk(d)
    elif isinstance(doc, dict):
        t = doc.get("@type")
        types = t if isinstance(t, list) else [t]
        if "JobPosting" in types:
            yield doc
        for key in ("@graph", "itemListElement", "item", "mainEntity"):
            if key in doc:
                yield from _walk(doc[key])


def country_to_iso(value: Any) -> Optional[str]:
    """JSON-LD addressCountry is an ISO code, a name, or a {name: ...} object. Return an ISO code or None."""
    if isinstance(value, dict):
        value = value.get("name") or value.get("@id")
    if not isinstance(value, str) or not value.strip():
        return None
    g = load_gazetteer()
    v = value.strip()
    if len(v) == 2 and v.upper() in g["countries"]:
        return v.upper()
    return _alias_map(g).get(norm(v))


def _location(lp: Any) -> tuple[str, Optional[str]]:
    places = lp if isinstance(lp, list) else [lp]
    labels, iso = [], None
    for p in places:
        if not isinstance(p, dict):
            continue
        a = p.get("address", p)
        if isinstance(a, str):
            labels.append(a)
            continue
        if not isinstance(a, dict):
            continue
        bits = [a.get("addressLocality"), a.get("addressRegion"), _country_label(a.get("addressCountry"))]
        labels.append(", ".join(str(b) for b in bits if b))
        iso = iso or country_to_iso(a.get("addressCountry"))
    return " / ".join(x for x in labels if x), iso


def _country_label(c: Any) -> Optional[str]:
    if isinstance(c, dict):
        return c.get("name")
    return c if isinstance(c, str) else None


def postings_from_page(page: Page, page_url: str = "") -> list[RawJob]:
    out = []
    for doc in page.jsonld:
        for jp in _walk(doc):
            title = jp.get("title") or jp.get("name")
            if not title:
                continue
            loc, iso = _location(jp.get("jobLocation"))
            remote = str(jp.get("jobLocationType", "")).upper() == "TELECOMMUTE" or None
            if not loc and jp.get("applicantLocationRequirements"):
                req = jp["applicantLocationRequirements"]
                req = req if isinstance(req, list) else [req]
                loc = " / ".join(str(r.get("name", "")) for r in req if isinstance(r, dict) and r.get("name"))
                if not iso and req and isinstance(req[0], dict):
                    iso = country_to_iso(req[0].get("name"))
            ident = jp.get("identifier")
            ident = ident.get("value") if isinstance(ident, dict) else ident
            org = jp.get("hiringOrganization")
            org_name = org.get("name") if isinstance(org, dict) else (org if isinstance(org, str) else "")
            et = jp.get("employmentType")
            et = ", ".join(et) if isinstance(et, list) else (et or "")
            url = jp.get("url") or page_url
            out.append(RawJob(
                source="jsonld", external_id=str(ident or url or title), title=str(title), url=str(url),
                location=loc, country_hint=iso, remote_hint=remote, department=str(jp.get("occupationalCategory") or ""),
                employment_type=str(et), posted_at=jp.get("datePosted"),
                description=html_to_text(str(jp.get("description") or ""), 600)))
            out[-1].department = out[-1].department or ""
            # remember who the posting says it is for; callers may use it to attach the job to a company
            setattr(out[-1], "org_name", org_name)
    return out
