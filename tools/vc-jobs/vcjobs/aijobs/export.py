"""Exports for the AI-jobs section: CSV, JSON, and the registry summary the project page shows."""
from __future__ import annotations

import csv
import io
import json
from collections import Counter

from .registry import Employer, Programme

COLUMNS = ["score", "band", "access", "employer", "category", "title", "location", "regions", "remote", "family",
           "confidence", "posted_at", "url", "flags"]


def to_csv(rows: list[dict]) -> str:
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(COLUMNS)
    for r in rows:
        w.writerow([";".join(r[c]) if isinstance(r[c], list) else r[c] for c in COLUMNS])
    return buf.getvalue()


def to_json(rows: list[dict]) -> str:
    keep = COLUMNS + ["signals"]
    return json.dumps([{c: r[c] for c in keep} for r in rows], indent=1, ensure_ascii=False)


def registry_summary(employers: list[Employer], programmes: list[Programme], meta: dict) -> dict:
    return {
        "employers": len(employers),
        "with_boards": sum(1 for e in employers if e.boards),
        "by_category": dict(Counter(e.category for e in employers)),
        "by_evidence": dict(Counter(e.evidence for e in employers)),
        "programmes": len(programmes),
        "resources": len(meta.get("resources", [])),
        "verified_on": meta.get("verified_on"),
    }
