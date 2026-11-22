"""Location strings -> countries and regions (UK / US / EU / ...).

A small rule-based classifier over a hand-written gazetteer (data/gazetteer.json).
It is deterministic, offline and cheap, and it says how sure it is. Anything it
cannot settle (for example a bare "Cambridge") comes back ambiguous and low
confidence, which is what the optional AI layer is for.

The TypeScript port in src/lib/vc-jobs/geo.ts follows these steps exactly and is
checked against tests/fixtures/geo_cases.json, which this file generates.

Steps
  1. Split the string into *alternatives* ("London / New York", "Berlin or Paris").
  2. Split each alternative into *parts* ("Austin, TX, USA").
  3. Resolve each part against the gazetteer: macro region, country, city,
     state or province, two-letter code, or "<city> <country>" suffix form.
  4. Ambiguous names (London ON, Cambridge MA) are settled by the other parts of
     the same alternative; otherwise by a stated default, with medium confidence.
  5. Parts of one alternative that disagree (Tbilisi, Georgia) lower confidence.
"""
from __future__ import annotations

import json
import re
import unicodedata
from functools import lru_cache
from importlib import resources
from typing import Optional

REGION_ORDER = ["UK", "US", "EU", "EUROPE_OTHER", "OTHER"]

ALT_SPLIT = re.compile(r"[;|/·•]|\s+or\s+|\s+and\s+|\s*&\s*|\s*\+\s*", re.I)
PART_SPLIT = re.compile(r"[,()–—]|\s-\s")


@lru_cache(maxsize=1)
def load_gazetteer() -> dict:
    with resources.files("vcjobs").joinpath("data/gazetteer.json").open("r", encoding="utf-8") as f:
        return json.load(f)


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    s = s.lower().replace("ß", "ss")
    s = re.sub(r"[’'`]", "", s)
    s = s.replace(".", "")
    s = re.sub(r"[-–—_]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def _strip_noise(t: str, noise: list[str]) -> str:
    for w in sorted(noise, key=len, reverse=True):
        t = re.sub(rf"\b{re.escape(w)}\b", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def _alias_map(g: dict) -> dict:
    m = {}
    for iso, c in g["countries"].items():
        for a in c["aliases"]:
            m[a] = iso
    return m


def _code_candidates(code: str, g: dict) -> list[str]:
    """Countries a bare two-letter capital code could mean. 'US' stands for 'a US state'."""
    out = []
    if code in g["us_states"]:
        out.append("US")
    if code in g["ca_provinces"]:
        out.append("CA")
    if code in g["countries"] and code not in out:
        out.append(code)
    return out


def _lookup(t: str, raw: str, g: dict, alias: dict, nparts: int, depth: int = 0) -> list[dict]:
    """Return hits for one normalised part. Hit kinds: macro, country, city, state, code, ambiguous."""
    if not t:
        return []
    if t in g["macro"]:
        m = g["macro"][t]
        return [{"kind": "macro", "regions": m["regions"], "broad": m["broad"]}]
    if t in alias:
        return [{"kind": "country", "countries": [alias[t]]}]
    if t in g["cities"]:
        return [{"kind": "city", "countries": [g["cities"][t]]}]
    if t in g["ambiguous_cities"]:
        a = g["ambiguous_cities"][t]
        return [{"kind": "ambiguous", "name": t, "candidates": a["candidates"], "default": a["default"]}]
    if t in g["ca_province_names"]:
        return [{"kind": "state", "countries": ["CA"]}]
    if t in g["us_state_names"]:
        return [{"kind": "state", "countries": ["US"]}]
    raw_t = raw.strip()
    if re.fullmatch(r"[A-Z]{2}", raw_t):
        cands = _code_candidates(raw_t, g)
        if len(cands) == 1:
            return [{"kind": "code", "countries": cands}]
        if len(cands) > 1:
            default = cands[-1] if nparts == 1 else cands[0]  # alone: the ISO country; after a city: the US state
            if nparts == 1 and "US" in cands and len(cands) == 2:
                default = [c for c in cands if c != "US"][0]
            return [{"kind": "ambiguous", "name": raw_t, "candidates": cands, "default": default}]
    # suffix forms: "london uk", "austin TX", "berlin germany"
    words = t.split(" ")
    raw_words = raw_t.split()
    if depth == 0 and len(words) >= 2:
        if len(raw_words) == len(words) and re.fullmatch(r"[A-Z]{2}", raw_words[-1]):
            cands = _code_candidates(raw_words[-1], g)
            head = " ".join(words[:-1])
            head_hits = _lookup(head, " ".join(raw_words[:-1]), g, alias, nparts, 1)
            if head_hits and cands:
                tail = {"kind": "code", "countries": cands} if len(cands) == 1 else {
                    "kind": "ambiguous", "name": raw_words[-1], "candidates": cands, "default": cands[0]}
                return head_hits + [tail]
        for k in (3, 2, 1):
            if len(words) > k:
                tail_t = " ".join(words[-k:])
                head = " ".join(words[:-k])
                if tail_t in alias:
                    head_hits = _lookup(head, " ".join(raw_words[:-k]), g, alias, nparts, 1)
                    if head_hits:
                        return head_hits + [{"kind": "country", "countries": [alias[tail_t]]}]
    return []


def _resolve_part(raw: str, g: dict, alias: dict, nparts: int) -> tuple[list[dict], Optional[str]]:
    t = norm(raw)
    if not t:
        return [], None
    tries = [t]
    t2 = _strip_noise(t, g["noise_words"])
    if t2 != t:
        tries.append(t2)
    for cand in tries:
        if not cand:
            return [], None          # the part was only noise ("Remote", "Hybrid")
        hits = _lookup(cand, raw, g, alias, nparts)
        if hits:
            return hits, None
    return [], t


def _pick_ambiguous(h: dict, context: set[str]) -> tuple[Optional[str], str]:
    """Return (country, how) for an ambiguous hit. how: 'context' | 'default' | 'none'."""
    inter = [c for c in h["candidates"] if c in context]
    if len(inter) == 1:
        return inter[0], "context"
    if len(inter) > 1:
        return inter[0], "context"
    if h["default"]:
        return h["default"], "default"
    return None, "none"


def classify_location(raw: Optional[str]) -> dict:
    g = load_gazetteer()
    alias = _alias_map(g)
    text = raw or ""
    n_all = norm(text)
    remote = any(re.search(rf"\b{re.escape(w)}\b", n_all) for w in g["remote_words"])

    countries: set[str] = set()
    macro_regions: set[str] = set()
    broad = False
    ambiguous = False
    defaulted = False
    conflict = False
    unresolved: list[str] = []
    any_hit = False

    for alt in ALT_SPLIT.split(text):
        if not alt or not alt.strip():
            continue
        parts = [p for p in PART_SPLIT.split(alt) if p and p.strip()]
        hits: list[dict] = []
        for p in parts:
            h, bad = _resolve_part(p, g, alias, len(parts))
            hits += h
            if bad:
                unresolved.append(bad)
        definite = {c for h in hits if h["kind"] in ("country", "city", "state", "code") for c in h["countries"]}
        alt_countries: set[str] = set(definite)
        amb = [h for h in hits if h["kind"] == "ambiguous"]
        shared: set[str] = set()
        if len(amb) >= 2:
            shared = set(amb[0]["candidates"])
            for h in amb[1:]:
                shared &= set(h["candidates"])
        context = definite or shared
        for h in hits:
            if h["kind"] == "macro":
                macro_regions.update(h["regions"])
                broad = broad or h["broad"]
                any_hit = True
            elif h["kind"] == "ambiguous":
                c, how = _pick_ambiguous(h, context)
                if c:
                    alt_countries.add(c)
                    if how == "default":
                        ambiguous = defaulted = True
                else:
                    ambiguous = True
                    unresolved.append(h["name"])
        # parts of one alternative that name different countries disagree (but one-country + 'US' state codes are fine)
        if len(definite) > 1:
            conflict = True
        if alt_countries:
            any_hit = True
        countries |= alt_countries

    regions = {g["countries"][c]["region"] for c in countries if c in g["countries"]} | macro_regions
    if conflict:
        conf = "low"
    elif not any_hit:
        conf = "medium" if remote and not unresolved else "low"
    elif unresolved and not countries:
        conf = "low"
    elif ambiguous or unresolved or broad:
        conf = "medium"
    else:
        conf = "high"
    if ambiguous and not countries and not macro_regions:
        conf = "low"
    return {
        "countries": sorted(countries),
        "regions": [r for r in REGION_ORDER if r in regions],
        "remote": remote,
        "broad": broad,
        "ambiguous": ambiguous,
        "confidence": conf,
        "unresolved": sorted(set(unresolved)),
    }


def classify_job_location(location: str, country_hint: Optional[str] = None, remote_hint: Optional[bool] = None) -> dict:
    """Prefer a structured country from the source; fall back to parsing the string."""
    g = load_gazetteer()
    base = classify_location(location)
    if country_hint and country_hint.upper() in g["countries"]:
        iso = country_hint.upper()
        region = g["countries"][iso]["region"]
        base["countries"] = sorted(set(base["countries"]) | {iso}) if base["confidence"] == "high" and iso in base["countries"] else [iso]
        base["regions"] = [region]
        base["ambiguous"] = False
        base["confidence"] = "high"
        base["unresolved"] = []
    if remote_hint is not None:
        base["remote"] = base["remote"] or bool(remote_hint)
    return base
