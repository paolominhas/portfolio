import json
from pathlib import Path

import httpx
import pytest

from vcjobs.config import Settings
from vcjobs.http import Cache, Fetcher
from vcjobs.store import Store

FIX = Path(__file__).parent / "fixtures"
SYN = FIX / "synthetic"


def syn(name: str) -> str:
    return (SYN / name).read_text(encoding="utf-8")


class FakeWeb:
    """A tiny in-memory web: {url: (status, body, headers)}. Records every request; robots.txt defaults to 404."""

    def __init__(self, pages: dict):
        self.pages, self.log = dict(pages), []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        self.log.append((request.method, url, dict(request.headers)))
        if url in self.pages:
            v = self.pages[url]
            if callable(v):
                return v(request)
            status, body, *h = v
            return httpx.Response(status, text=body, headers=(h[0] if h else {}))
        if url.endswith("/robots.txt"):
            return httpx.Response(404)
        return httpx.Response(404, text="not found")

    def fetched(self, url):
        return [u for _, u, _ in self.log if u == url]


@pytest.fixture
def settings():
    s = Settings()
    s.min_delay_s = 0.0
    s.contact = "test@example.org"
    return s


def make_fetcher(web: FakeWeb, settings, sleeps=None):
    return Fetcher(settings, transport=httpx.MockTransport(web), cache=Cache(":memory:"),
                   sleep=(sleeps.append if sleeps is not None else (lambda s: None)))


@pytest.fixture
def store():
    return Store(":memory:")
