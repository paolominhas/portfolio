"""Tiny, dependency-free HTML scanner: links, script/iframe sources, JSON-LD blocks, visible text."""
from __future__ import annotations

import html
import json
import re
from dataclasses import dataclass, field
from html.parser import HTMLParser
from urllib.parse import urljoin


@dataclass
class Page:
    links: list[tuple[str, str]] = field(default_factory=list)   # (absolute href, anchor text)
    sources: list[str] = field(default_factory=list)              # script/iframe/link src, absolute
    jsonld: list = field(default_factory=list)                    # parsed JSON-LD documents
    next_data: object = None                                      # parsed __NEXT_DATA__ if present
    text: str = ""
    title: str = ""


class _Scan(HTMLParser):
    SKIP = {"script", "style", "noscript", "template"}

    def __init__(self, base: str):
        super().__init__(convert_charrefs=True)
        self.base = base
        self.page = Page()
        self._a_href: str | None = None
        self._a_text: list[str] = []
        self._script: str | None = None
        self._script_buf: list[str] = []
        self._skip = 0
        self._text: list[str] = []
        self._in_title = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "a" and a.get("href"):
            self._a_href, self._a_text = a["href"], []
        elif tag in ("script", "iframe", "link", "img") and (a.get("src") or (tag == "link" and a.get("href"))):
            self.page.sources.append(urljoin(self.base, a.get("src") or a.get("href") or ""))
        if tag == "script":
            self._script = (a.get("type") or "").lower() if not a.get("src") else None
            if a.get("id") == "__NEXT_DATA__":
                self._script = "__next_data__"
            self._script_buf = []
        if tag in self.SKIP:
            self._skip += 1
        if tag == "title":
            self._in_title = True

    def handle_endtag(self, tag):
        if tag == "a" and self._a_href is not None:
            self.page.links.append((urljoin(self.base, self._a_href), " ".join("".join(self._a_text).split())))
            self._a_href = None
        if tag == "script":
            body = "".join(self._script_buf).strip()
            if self._script in ("application/ld+json", "__next_data__") and body:
                try:
                    doc = json.loads(body)
                    if self._script == "__next_data__":
                        self.page.next_data = doc
                    else:
                        self.page.jsonld.append(doc)
                except ValueError:
                    pass
            self._script = None
        if tag in self.SKIP and self._skip:
            self._skip -= 1
        if tag == "title":
            self._in_title = False

    def handle_data(self, data):
        if self._script is not None:
            self._script_buf.append(data)
            return
        if self._in_title:
            self.page.title += data
        if self._a_href is not None:
            self._a_text.append(data)
        if not self._skip:
            self._text.append(data)


def scan(html_text: str, base_url: str = "") -> Page:
    s = _Scan(base_url)
    try:
        s.feed(html_text or "")
        s.close()
    except Exception:   # malformed HTML must never kill a run
        pass
    s.page.text = " ".join(" ".join(s._text).split())
    s.page.title = " ".join(s.page.title.split())
    return s.page


_TAG = re.compile(r"<[^>]+>")


def html_to_text(s: str, limit: int = 1500) -> str:
    """Plain text from an HTML fragment, possibly entity-escaped twice (Greenhouse does that)."""
    for _ in range(2):
        s = html.unescape(s or "")
    s = re.sub(r"</(p|div|li|h\d|br)>|<br\s*/?>", "\n", s, flags=re.I)
    s = _TAG.sub("", s)
    s = re.sub(r"[ \t\r\f\v]+", " ", s)
    s = re.sub(r"\n\s*\n+", "\n", s).strip()
    return s[:limit]
