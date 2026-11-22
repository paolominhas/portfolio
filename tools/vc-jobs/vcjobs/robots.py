"""robots.txt per RFC 9309: longest matching rule wins, Allow beats Disallow on a tie,
* and $ wildcards, product-token group selection, and the status-code rules
(4xx = no rules = allow; 5xx or unreachable = disallow everything for now).

The TypeScript twin in src/lib/vc-jobs/robots.ts is checked against
tests/fixtures/robots_cases.json, which tests/test_robots.py generates.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Optional
from urllib.parse import unquote, urlsplit


@dataclass
class Group:
    agents: list[str]
    rules: list[tuple[str, str]] = field(default_factory=list)   # ("allow"|"disallow", pattern)
    crawl_delay: Optional[float] = None


@dataclass
class Robots:
    groups: list[Group]
    allow_all: bool = False
    disallow_all: bool = False

    @classmethod
    def from_status(cls, status: Optional[int], body: str = "") -> "Robots":
        if status is None or status >= 500:
            return cls([], disallow_all=True)
        if 400 <= status < 500:
            return cls([], allow_all=True)
        return parse(body)

    def _group(self, agent: str) -> Optional[Group]:
        token = agent.split("/")[0].strip().lower()
        best, best_len = None, -1
        for g in self.groups:
            for a in g.agents:
                a = a.lower()
                if a == "*":
                    continue
                if token.startswith(a) or a == token:
                    if len(a) > best_len:
                        best, best_len = g, len(a)
        if best is not None:
            return best
        merged = [g for g in self.groups if "*" in [a.lower() for a in g.agents]]
        if not merged:
            return None
        out = Group(["*"])
        for g in merged:
            out.rules += g.rules
            if g.crawl_delay is not None:
                out.crawl_delay = g.crawl_delay
        return out

    def allowed(self, agent: str, url: str) -> bool:
        if self.disallow_all:
            return False
        if self.allow_all:
            return True
        g = self._group(agent)
        if g is None:
            return True
        parts = urlsplit(url)
        path = parts.path or "/"
        if parts.query:
            path += "?" + parts.query
        path = _norm_path(path)
        best_len, verdict = -1, True
        for kind, pat in g.rules:
            if pat == "":
                continue
            if _matches(_norm_path(pat), path):
                ln = len(pat)
                if ln > best_len or (ln == best_len and kind == "allow"):
                    best_len, verdict = ln, kind == "allow"
        return verdict

    def crawl_delay(self, agent: str) -> Optional[float]:
        g = self._group(agent)
        return g.crawl_delay if g else None


def _norm_path(p: str) -> str:
    # compare percent-decoded, except keep it simple: RFC 9309 asks for octet-wise comparison after normalisation
    return unquote(p)


def _matches(pattern: str, path: str) -> bool:
    anchored = pattern.endswith("$")
    if anchored:
        pattern = pattern[:-1]
    rx = "".join(".*" if ch == "*" else re.escape(ch) for ch in pattern)
    return re.match(rx + ("$" if anchored else ""), path) is not None


def parse(text: str) -> Robots:
    groups: list[Group] = []
    cur: Optional[Group] = None
    last_was_agent = False
    for line in (text or "").splitlines():
        line = line.split("#", 1)[0].strip()
        if not line or ":" not in line:
            continue
        key, val = line.split(":", 1)
        key, val = key.strip().lower(), val.strip()
        if key == "user-agent":
            if cur is None or not last_was_agent:
                cur = Group([])
                groups.append(cur)
            cur.agents.append(val)
            last_was_agent = True
            continue
        last_was_agent = False
        if cur is None:
            continue
        if key in ("allow", "disallow"):
            cur.rules.append((key, val))
        elif key == "crawl-delay":
            try:
                cur.crawl_delay = float(val)
            except ValueError:
                pass
    return Robots(groups)
