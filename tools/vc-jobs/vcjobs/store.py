"""SQLite store. One file, no server. Jobs are never deleted: a job that stops appearing is marked closed."""
from __future__ import annotations

import json
import sqlite3
import time
from pathlib import Path
from typing import Iterable, Optional

from .models import Job

SCHEMA = """
CREATE TABLE IF NOT EXISTS jobs (
  key TEXT PRIMARY KEY, dedupe TEXT, company TEXT, company_slug TEXT, fund_ids TEXT, source TEXT, external_id TEXT,
  title TEXT, url TEXT, location TEXT, countries TEXT, regions TEXT, remote INT, geo_confidence TEXT,
  department TEXT, employment_type TEXT, posted_at TEXT, function TEXT, seniority TEXT, early_career INT,
  first_seen REAL, last_seen REAL, closed_at REAL);
CREATE INDEX IF NOT EXISTS jobs_company ON jobs(company_slug);
CREATE TABLE IF NOT EXISTS companies (
  slug TEXT, fund_id TEXT, name TEXT, website TEXT, ats_platform TEXT, ats_token TEXT, ats_region TEXT,
  resolved_via TEXT, jobs_found INT, status TEXT, updated_at REAL, PRIMARY KEY (slug, fund_id));
CREATE TABLE IF NOT EXISTS runs (id INTEGER PRIMARY KEY AUTOINCREMENT, started_at REAL, finished_at REAL, args TEXT, stats TEXT);
"""


class Store:
    def __init__(self, path: str | Path = ":memory:"):
        if str(path) != ":memory:":
            Path(path).parent.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(str(path), check_same_thread=False)
        self.db.row_factory = sqlite3.Row
        self.db.executescript(SCHEMA)

    def start_run(self, args: dict) -> int:
        cur = self.db.execute("INSERT INTO runs (started_at, args) VALUES (?,?)", (time.time(), json.dumps(args)))
        self.db.commit()
        return cur.lastrowid

    def finish_run(self, run_id: int, stats: dict):
        self.db.execute("UPDATE runs SET finished_at=?, stats=? WHERE id=?", (time.time(), json.dumps(stats), run_id))
        self.db.commit()

    def save_company(self, **kw):
        kw.setdefault("updated_at", time.time())
        cols = ["slug", "fund_id", "name", "website", "ats_platform", "ats_token", "ats_region", "resolved_via", "jobs_found", "status", "updated_at"]
        self.db.execute(
            f"INSERT OR REPLACE INTO companies ({','.join(cols)}) VALUES ({','.join('?' for _ in cols)})",
            [kw.get(c) for c in cols])
        self.db.commit()

    def upsert_jobs(self, jobs: Iterable[Job], dedupe_keys: dict[str, str], now: Optional[float] = None) -> tuple[int, int]:
        """Insert or refresh. Returns (new, refreshed)."""
        now = now or time.time()
        new = refreshed = 0
        for j in jobs:
            row = self.db.execute("SELECT first_seen, fund_ids FROM jobs WHERE key=?", (j.key,)).fetchone()
            first = row["first_seen"] if row else now
            if row:   # the same ATS job reached through two funds' boards keeps both funds
                j.fund_ids = sorted(set(json.loads(row["fund_ids"])) | set(j.fund_ids))
            self.db.execute(
                "INSERT OR REPLACE INTO jobs VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                (j.key, dedupe_keys.get(j.key, ""), j.company, j.company_slug, json.dumps(j.fund_ids), j.source, j.external_id,
                 j.title, j.url, j.location, json.dumps(j.countries), json.dumps(j.regions), int(j.remote), j.geo_confidence,
                 j.department, j.employment_type, j.posted_at, j.function, j.seniority, int(j.early_career), first, now, None))
            new, refreshed = (new, refreshed + 1) if row else (new + 1, refreshed)
        self.db.commit()
        return new, refreshed

    def close_missing(self, company_slug: str, source: str, seen_keys: set[str], now: Optional[float] = None) -> int:
        now = now or time.time()
        rows = self.db.execute(
            "SELECT key FROM jobs WHERE company_slug=? AND source=? AND closed_at IS NULL", (company_slug, source)).fetchall()
        gone = [r["key"] for r in rows if r["key"] not in seen_keys]
        for k in gone:
            self.db.execute("UPDATE jobs SET closed_at=? WHERE key=?", (now, k))
        self.db.commit()
        return len(gone)

    def query(self, *, regions: Optional[list[str]] = None, early_career: bool = False, q: str = "",
              function: str = "", remote: Optional[bool] = None, open_only: bool = True, limit: int = 0) -> list[dict]:
        sql, args = "SELECT * FROM jobs WHERE 1=1", []
        if open_only:
            sql += " AND closed_at IS NULL"
        if early_career:
            sql += " AND early_career=1"
        if function:
            sql += " AND function=?"
            args.append(function)
        if q:
            sql += " AND (lower(title) LIKE ? OR lower(company) LIKE ?)"
            args += [f"%{q.lower()}%"] * 2
        if remote is not None:
            sql += " AND remote=?"
            args.append(int(remote))
        sql += " ORDER BY company, title"
        out = []
        for r in self.db.execute(sql, args):
            d = dict(r)
            for k in ("fund_ids", "countries", "regions"):
                d[k] = json.loads(d[k])
            if regions and not (set(regions) & set(d["regions"])):
                continue
            out.append(d)
            if limit and len(out) >= limit:
                break
        return out
