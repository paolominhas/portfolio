"""Exports: CSV, JSON, and summary.json (the small file the project page can read)."""
from __future__ import annotations

import csv
import io
import json
import time
from collections import Counter, defaultdict
from typing import Optional

from .store import Store

COLUMNS = ["company", "title", "location", "regions", "remote", "function", "seniority", "early_career",
           "source", "posted_at", "url", "geo_confidence", "fund_ids"]


def dedupe_rows(rows: list[dict]) -> list[dict]:
    """Same company + title + place reached by two routes: keep the one from the real ATS."""
    best: dict[str, dict] = {}
    rank = {"jsonld": 1, "llm": 0}
    for r in rows:
        k = r["dedupe"] or r["key"]
        cur = best.get(k)
        if cur is None or rank.get(r["source"], 2) > rank.get(cur["source"], 2):
            best[k] = r
    return list(best.values())


def to_csv(rows: list[dict]) -> str:
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(COLUMNS)
    for r in rows:
        w.writerow([";".join(r[c]) if isinstance(r[c], list) else r[c] for c in COLUMNS])
    return buf.getvalue()


def to_json(rows: list[dict]) -> str:
    return json.dumps([{c: r[c] for c in COLUMNS} for r in rows], indent=1, ensure_ascii=False)


def summary(store: Store, stats: Optional[dict] = None, fixture: bool = False) -> dict:
    rows = dedupe_rows(store.query())
    by_region, by_source, by_fund = Counter(), Counter(), defaultdict(lambda: {"jobs": 0, "companies": set()})
    for r in rows:
        for reg in (r["regions"] or ["UNKNOWN"]):
            by_region[reg] += 1
        by_source[r["source"]] += 1
        for f in r["fund_ids"]:
            by_fund[f]["jobs"] += 1
            by_fund[f]["companies"].add(r["company_slug"])
    return {
        "schema": 1,
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "fixture": fixture,
        "jobs_open": len(rows),
        "companies": len({r["company_slug"] for r in rows}),
        "early_career": sum(1 for r in rows if r["early_career"]),
        "remote": sum(1 for r in rows if r["remote"]),
        "by_region": dict(by_region),
        "by_ats": dict(by_source),
        "by_fund": {k: {"jobs": v["jobs"], "companies": len(v["companies"])} for k, v in sorted(by_fund.items())},
        "run": stats or {},
    }
