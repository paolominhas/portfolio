"""The only place that touches the network.

What it does for every request, in this order:
  1. refuse anything that is not http(s);
  2. check robots.txt for the host (RFC 9309) and refuse disallowed paths;
  3. serve a fresh cached copy if there is one, else send a conditional GET (ETag / Last-Modified);
  4. wait so that one host never sees more than one request per `min_delay_s` (or its Crawl-delay);
  5. retry 429 / 5xx / timeouts with exponential backoff, honouring Retry-After;
  6. refuse bodies larger than `max_bytes`.

Tests inject an httpx.MockTransport, so the whole stack runs with no network.
"""
from __future__ import annotations

import sqlite3
import threading
import time
from dataclasses import dataclass
from email.utils import parsedate_to_datetime
from typing import Callable, Optional
from urllib.parse import urlsplit

import httpx

from .config import Settings
from .robots import Robots


class FetchError(Exception):
    def __init__(self, url: str, reason: str, status: Optional[int] = None):
        super().__init__(f"{reason}: {url}")
        self.url, self.reason, self.status = url, reason, status


class RobotsDisallowed(FetchError):
    def __init__(self, url: str):
        super().__init__(url, "disallowed by robots.txt")


@dataclass
class Response:
    url: str
    status: int
    text: str
    headers: dict
    from_cache: bool = False

    def json(self):
        import json
        return json.loads(self.text)


class Cache:
    def __init__(self, path: str = ":memory:"):
        self._lock = threading.Lock()
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.execute(
            "CREATE TABLE IF NOT EXISTS http_cache (url TEXT PRIMARY KEY, status INT, body TEXT, etag TEXT, last_modified TEXT, ctype TEXT, fetched_at REAL)")

    def get(self, url: str):
        with self._lock:
            return self.db.execute(
                "SELECT status, body, etag, last_modified, ctype, fetched_at FROM http_cache WHERE url=?", (url,)).fetchone()

    def put(self, url: str, status: int, body: str, etag: Optional[str], lm: Optional[str], ctype: str):
        with self._lock:
            self.db.execute(
                "INSERT OR REPLACE INTO http_cache VALUES (?,?,?,?,?,?,?)", (url, status, body, etag, lm, ctype, time.time()))
            self.db.commit()

    def touch(self, url: str):
        with self._lock:
            self.db.execute("UPDATE http_cache SET fetched_at=? WHERE url=?", (time.time(), url))
            self.db.commit()


class Fetcher:
    def __init__(self, settings: Optional[Settings] = None, transport: Optional[httpx.BaseTransport] = None,
                 cache: Optional[Cache] = None, sleep: Callable[[float], None] = time.sleep,
                 clock: Callable[[], float] = time.monotonic):
        self.s = settings or Settings()
        self.client = httpx.Client(
            transport=transport, timeout=self.s.timeout_s, follow_redirects=True,
            headers={"User-Agent": self.s.user_agent, "Accept-Language": "en"})
        self.cache = cache or Cache()
        self._sleep, self._clock = sleep, clock
        self._last: dict[str, float] = {}
        self._host_locks: dict[str, threading.Lock] = {}
        self._robots: dict[str, tuple[float, Robots]] = {}
        self._robots_text: dict[str, str] = {}
        self._meta_lock = threading.Lock()
        self.requests_made = 0
        self.blocked_by_robots: list[str] = []

    # -- politeness ---------------------------------------------------------
    def _host_lock(self, host: str) -> threading.Lock:
        with self._meta_lock:
            return self._host_locks.setdefault(host, threading.Lock())

    def _wait(self, host: str, delay: float):
        now = self._clock()
        last = self._last.get(host)
        if last is not None and now - last < delay:
            self._sleep(delay - (now - last))
        self._last[host] = self._clock()

    # -- robots -------------------------------------------------------------
    def robots_for(self, url: str) -> Robots:
        p = urlsplit(url)
        origin = f"{p.scheme}://{p.netloc}"
        with self._meta_lock:
            hit = self._robots.get(origin)
        if hit and time.time() - hit[0] < self.s.robots_ttl_s:
            return hit[1]
        robots_url = origin + "/robots.txt"
        try:
            r = self._raw_get(robots_url, p.netloc, delay=self.s.min_delay_s)
            robots = Robots.from_status(r.status_code, r.text if r.status_code < 400 else "")
            self._robots_text[origin] = r.text if r.status_code < 400 else ""
        except (httpx.HTTPError, FetchError):
            robots = Robots.from_status(None)
        with self._meta_lock:
            self._robots[origin] = (time.time(), robots)
        return robots

    def sitemaps_for(self, url: str) -> list[str]:
        """Sitemap: lines from the host's robots.txt (read once, shared with the robots check)."""
        import re
        self.robots_for(url)
        p = urlsplit(url)
        text = self._robots_text.get(f"{p.scheme}://{p.netloc}", "")
        return re.findall(r"(?im)^\s*sitemap:\s*(\S+)", text)

    # -- network ------------------------------------------------------------
    def _raw_get(self, url: str, host: str, delay: float, headers: Optional[dict] = None) -> httpx.Response:
        attempt = 0
        while True:
            with self._host_lock(host):
                self._wait(host, delay)
                try:
                    self.requests_made += 1
                    resp = self.client.get(url, headers=headers or {})
                except (httpx.TimeoutException, httpx.TransportError) as e:
                    if attempt >= self.s.max_retries:
                        raise FetchError(url, f"network error ({type(e).__name__})")
                    resp = None
            if resp is not None:
                if resp.status_code in (429, 502, 503, 504) and attempt < self.s.max_retries:
                    wait = _retry_after(resp.headers.get("retry-after")) or min(30.0, 2.0 ** (attempt + 1))
                    self._sleep(wait)
                    attempt += 1
                    continue
                if len(resp.content) > self.s.max_bytes:
                    raise FetchError(url, f"body larger than {self.s.max_bytes} bytes", resp.status_code)
                return resp
            self._sleep(min(30.0, 2.0 ** (attempt + 1)))
            attempt += 1

    def get(self, url: str, *, accept: Optional[str] = None, ttl: Optional[int] = None) -> Response:
        p = urlsplit(url)
        if p.scheme not in ("http", "https") or not p.netloc:
            raise FetchError(url, "not an http(s) URL")
        robots = self.robots_for(url) if self.s.obey_robots else None
        if robots is not None and not robots.allowed(self.s.user_agent, url):
            self.blocked_by_robots.append(url)
            raise RobotsDisallowed(url)
        delay = self.s.min_delay_s
        if robots is not None:
            cd = robots.crawl_delay(self.s.user_agent)
            if cd:
                delay = max(delay, cd)
        ttl = self.s.cache_ttl_s if ttl is None else ttl
        cached = self.cache.get(url)
        headers = {"Accept": accept} if accept else {}
        if cached:
            status, body, etag, lm, ctype, fetched_at = cached
            if time.time() - fetched_at < ttl:
                return Response(url, status, body, {"content-type": ctype or ""}, True)
            if etag:
                headers["If-None-Match"] = etag
            if lm:
                headers["If-Modified-Since"] = lm
        resp = self._raw_get(url, p.netloc, delay, headers)
        if resp.status_code == 304 and cached:
            self.cache.touch(url)
            return Response(url, cached[0], cached[1], {"content-type": cached[4] or ""}, True)
        if resp.status_code == 200:
            self.cache.put(url, 200, resp.text, resp.headers.get("etag"), resp.headers.get("last-modified"),
                           resp.headers.get("content-type", ""))
        return Response(str(resp.url), resp.status_code, resp.text, dict(resp.headers))

    def close(self):
        self.client.close()


def _retry_after(v: Optional[str]) -> Optional[float]:
    if not v:
        return None
    try:
        return min(120.0, float(v))
    except ValueError:
        try:
            dt = parsedate_to_datetime(v)
            return max(0.0, min(120.0, dt.timestamp() - time.time()))
        except (TypeError, ValueError):
            return None
