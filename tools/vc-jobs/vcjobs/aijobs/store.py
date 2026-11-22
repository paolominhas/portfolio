"""The ai_jobs table. Lives in the same SQLite file as the VC-jobs tables; the existing tables are untouched."""
from __future__ import annotations

import json
import time
from dataclasses import dataclass, field
from typing import Iterable, Optional

from ..store import Store

SCHEMA = """
CREATE TABLE IF NOT EXISTS ai_jobs (
  key TEXT PRIMARY KEY, employer_id TEXT, employer TEXT, category TEXT, source TEXT, external_id TEXT,
  title TEXT, url TEXT, location TEXT, countries TEXT, regions TEXT, remote INT, access TEXT, department TEXT,
  employment_type TEXT, posted_at TEXT, score INT, band TEXT, family TEXT, signals TEXT, flags TEXT,
  confidence TEXT, first_seen REAL, last_seen REAL, closed_at REAL);
CREATE INDEX IF NOT EXISTS ai_jobs_employer ON ai_jobs(employer_id);
CREATE INDEX IF NOT EXISTS ai_jobs_score ON ai_jobs(score);
"""


@dataclass
class AiJob:
    key: str
    employer_id: str
    employer: str
    category: str
    source: str
    external_id: str
    title: str
    url: str
    location: str
    countries: list[str]
    regions: list[str]
    remote: bool
    access: str
    score: int
    band: str
    family: str
    signals: list[str] = field(default_factory=list)
    flags: list[str] = field(default_factory=list)
    confidence: str = "full-text"        # full-text | title-only
    department: str = ""
    employment_type: str = ""
    posted_at: Optional[str] = None


COLS = ["key", "employer_id", "employer", "category", "source", "external_id", "title", "url", "location", "countries",
        "regions", "remote", "access", "department", "employment_type", "posted_at", "score", "band", "family",
        "signals", "flags", "confidence"]
_JSON = ("countries", "regions", "signals", "flags")


class AiStore:
    def __init__(self, store: Store):
        self.db = store.db
        self.db.executescript(SCHEMA)

    def upsert(self, jobs: Iterable[AiJob], now: Optional[float] = None) -> tuple[int, int]:
        now = now or time.time()
        new = refreshed = 0
        for j in jobs:
            row = self.db.execute("SELECT first_seen FROM ai_jobs WHERE key=?", (j.key,)).fetchone()
            first = row["first_seen"] if row else now
            vals = []
            for c in COLS:
                v = getattr(j, c)
                vals.append(json.dumps(v) if c in _JSON else int(v) if c == "remote" else v)
            self.db.execute(
                f"INSERT OR REPLACE INTO ai_jobs ({','.join(COLS)},first_seen,last_seen,closed_at) VALUES ({','.join('?' for _ in COLS)},?,?,NULL)",
                vals + [first, now])
            new, refreshed = (new, refreshed + 1) if row else (new + 1, refreshed)
        self.db.commit()
        return new, refreshed

    def close_missing(self, employer_id: str, source: str, seen: set[str], now: Optional[float] = None) -> int:
        now = now or time.time()
        rows = self.db.execute("SELECT key FROM ai_jobs WHERE employer_id=? AND source=? AND closed_at IS NULL",
                               (employer_id, source)).fetchall()
        gone = [r["key"] for r in rows if r["key"] not in seen]
        for k in gone:
            self.db.execute("UPDATE ai_jobs SET closed_at=? WHERE key=?", (now, k))
        self.db.commit()
        return len(gone)

    def query(self, *, min_score: int = 0, access: Optional[list[str]] = None, category: str = "", q: str = "",
              region: Optional[list[str]] = None, open_only: bool = True, limit: int = 0) -> list[dict]:
        sql, args = "SELECT * FROM ai_jobs WHERE score>=?", [min_score]
        if open_only:
            sql += " AND closed_at IS NULL"
        if category:
            sql += " AND category=?"
            args.append(category)
        if q:
            sql += " AND (lower(title) LIKE ? OR lower(employer) LIKE ?)"
            args += [f"%{q.lower()}%"] * 2
        sql += " ORDER BY score DESC, employer, title"
        out = []
        for r in self.db.execute(sql, args):
            d = dict(r)
            for k in _JSON:
                d[k] = json.loads(d[k])
            if access and d["access"] not in access:
                continue
            if region and not (set(region) & set(d["regions"])):
                continue
            out.append(d)
            if limit and len(out) >= limit:
                break
        return out
