"""Fit score: how well does one job suit a graduate who codes and has maths or physics to MSc level?

It is a points table, not a model. Every point comes from a rule in data/fit_rules.json and is
reported back as a signal, so a score can always be explained line by line. The TypeScript twin
(src/lib/vc-jobs/fit.ts) reads the same JSON and is checked against tests/fixtures/fit_cases.json.

    score = role family (highest match) + early-career + degree wording + maths/physics words
            + code words + experience-years + PhD wording + seniority + employer AI weight
    clipped to 0..100; non-technical roles cap at 10; roles with no technical family cap at 25.

It reads the job *text*. It cannot know whether a posting is still open, whether the salary is
fair, or whether the team is good. Treat it as a sorting aid.
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from functools import lru_cache
from importlib import resources
from typing import Optional


@lru_cache(maxsize=1)
def load_rules() -> dict:
    with resources.files("vcjobs").joinpath("data/fit_rules.json").open("r", encoding="utf-8") as f:
        return json.load(f)


@lru_cache(maxsize=1)
def _compiled() -> dict:
    r = load_rules()
    rx = lambda s: re.compile(s, re.I)  # noqa: E731
    return {
        "non": rx(r["non_technical"]["pattern"]),
        "fam": [(f["name"], f["base"], rx(f["pattern"])) for f in r["families"]],
        "early_t": rx(r["early"]["title_pattern"]), "early_i": rx(r["early"]["intern_pattern"]),
        "early_p": rx(r["early"]["programme_pattern"]), "early_d": rx(r["early"]["desc_pattern"]),
        "sen": [(s["name"], s["points"], rx(s["pattern"])) for s in r["seniority"]],
        "years": rx(r["years"]["pattern"]),
        "phd_t": rx(r["phd"]["title_pattern"]), "phd_req": rx(r["phd"]["required_pattern"]),
        "phd_m": rx(r["phd"]["mention_pattern"]),
        "mast": rx(r["degree"]["masters_pattern"]), "bach": rx(r["degree"]["bachelors_pattern"]),
    }


@dataclass
class Fit:
    score: int
    band: str                       # strong | good | stretch | skip
    family: str                     # research | ml-ai | ... | non-technical | other
    signals: list[str] = field(default_factory=list)   # "+25 early-career title", "-30 senior title", ...
    flags: list[str] = field(default_factory=list)     # plain-words cautions

    def as_dict(self) -> dict:
        return {"score": self.score, "band": self.band, "family": self.family, "signals": self.signals, "flags": self.flags}


def _terms_hit(text: str, terms: list[str]) -> list[str]:
    low = text.lower()
    hits = []
    for t in terms:
        # whole-word match; terms such as "c++" end in a symbol so \b is not used on the right
        if re.search(r"(?<![a-z0-9])" + re.escape(t) + r"(?![a-z0-9])", low):
            hits.append(t)
    return hits


def _ladder(n: int, first: int, nxt: int, cap: int) -> int:
    return 0 if n == 0 else min(cap, first + nxt * (n - 1))


def band_for(score: int) -> str:
    b = load_rules()["bands"]
    return "strong" if score >= b["strong"] else "good" if score >= b["good"] else "stretch" if score >= b["stretch"] else "skip"


def score_job(title: str, description: str = "", department: str = "", *, ai_weight: int = 0) -> Fit:
    r, c = load_rules(), _compiled()
    title, description, department = title or "", description or "", department or ""
    text = f"{title}\n{department}\n{description}"
    sig: list[str] = []
    flags: list[str] = []
    total = 0

    def add(points: int, why: str):
        nonlocal total
        if points:
            total += points
            sig.append(f"{points:+d} {why}")

    # 1. role family: the non-technical filter first, then the best-scoring technical family
    non_tech = bool(c["non"].search(title))
    fam_name, fam_base = "other", 0
    for name, base, rx in c["fam"]:
        if rx.search(title) and base > fam_base:
            fam_name, fam_base = name, base
    if fam_name == "other":   # title silent: let the department speak (e.g. title "Engineer", team "Machine Learning")
        for name, base, rx in c["fam"]:
            if rx.search(department) and base > fam_base:
                fam_name, fam_base = name, base
        if fam_base:
            fam_base = max(fam_base - 6, 0)
            sig.append(f"family from department: {fam_name}")
    if non_tech:
        fam_name, fam_base = "non-technical", 0
        flags.append("non-technical role")
    elif fam_base:
        add(fam_base, f"role family: {fam_name}")

    # 2. early career
    e = r["early"]
    if c["early_t"].search(title):
        add(e["title_points"], "early-career title")
    elif c["early_p"].search(title):
        add(e["programme_points"], "residency/fellowship title")
    elif c["early_i"].search(title):
        add(e["intern_points"], "internship title")
        flags.append("internship: usually needs current enrolment")
    elif c["early_d"].search(description):
        add(e["desc_points"], "early-career wording in description")

    # 3. degree wording
    d = r["degree"]
    if c["mast"].search(text):
        add(d["masters_points"], "mentions a master's")
    elif c["bach"].search(text):
        add(d["bachelors_points"], "mentions a bachelor's")

    # 4. maths/physics and code vocabulary
    mp = r["maths_physics"]
    hits = _terms_hit(text, mp["terms"])
    add(_ladder(len(hits), mp["first_points"], mp["next_points"], mp["cap"]), f"maths/physics words ({', '.join(hits[:4])})" if hits else "")
    cd = r["code"]
    hits = _terms_hit(text, cd["terms"])
    add(_ladder(len(hits), cd["first_points"], cd["next_points"], cd["cap"]), f"code words ({', '.join(hits[:4])})" if hits else "")

    # 5. years of experience asked for (only counted near the word "experience")
    y, worst = r["years"], None
    for m in c["years"].finditer(description):
        lo, hi = max(0, m.start() - y["window"]), m.end() + y["window"]
        if y["context"] in description[lo:hi].lower():
            n = int(m.group(1))
            worst = n if worst is None else max(worst, n)
    if worst is not None:
        pts = next((t["points"] for t in y["tiers"] if worst >= t["min"]), 0)
        if pts:
            add(pts, f"asks for {worst}+ years of experience")
            flags.append(f"asks for {worst}+ years of experience")
        elif worst <= 2:
            add(y["low_points"], "asks for 2 years or less")

    # 6. PhD wording
    p = r["phd"]
    if c["phd_t"].search(title):
        add(p["title_points"], "PhD in the title")
        flags.append("PhD in title")
    elif c["phd_req"].search(description):
        add(p["required_points"], "PhD stated as required")
        flags.append("PhD stated as required")
    elif c["phd_m"].search(description):
        add(p["mention_points"], "PhD mentioned (not as required)")

    # 7. seniority (title only; first tier that matches)
    for name, pts, rx in c["sen"]:
        if rx.search(title):
            add(pts, f"{name} title")
            flags.append(f"{name}-level title")
            break

    # 8. employer AI weight
    add(ai_weight, "AI-focused employer")

    score = max(0, min(100, total))
    if fam_name == "non-technical":
        score = min(score, r["non_technical"]["cap"])
    elif fam_name == "other":
        score = min(score, r["no_family_cap"])
        flags.append("no technical role family recognised")
    return Fit(score, band_for(score), fam_name, sig, flags)


def access_for(regions: list[str], countries: list[str], remote: bool) -> tuple[str, str]:
    """Can Paolo (Italian passport, so UK and EU citizen) take this job without a visa?
    Returns (label, note): open | check | sponsorship."""
    a = load_rules()["access"]
    if any(x in a["open_regions"] for x in regions):
        return "open", "UK or EU location: no visa needed for a UK/EU citizen"
    if countries and all(cn in a["check_countries"] for cn in countries):
        return "check", "Switzerland/EEA: free movement applies, but a permit or registration is still needed"
    if not regions or (remote and not countries):
        return "check", "location unclear or remote: confirm where you may work from"
    return "sponsorship", "outside the UK and EU: expect to need visa sponsorship"
