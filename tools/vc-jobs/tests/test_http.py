import httpx
import pytest

from conftest import FakeWeb, make_fetcher
from vcjobs.http import FetchError, RobotsDisallowed


def test_robots_disallow_blocks_and_is_recorded(settings):
    web = FakeWeb({"https://x.com/robots.txt": (200, "User-agent: *\nDisallow: /secret\n"), "https://x.com/secret/a": (200, "hi"), "https://x.com/ok": (200, "ok")})
    f = make_fetcher(web, settings)
    assert f.get("https://x.com/ok").text == "ok"
    with pytest.raises(RobotsDisallowed):
        f.get("https://x.com/secret/a")
    assert f.blocked_by_robots == ["https://x.com/secret/a"]
    assert "https://x.com/secret/a" not in [u for _, u, _ in web.log]          # never even requested


def test_robots_5xx_means_closed(settings):
    web = FakeWeb({"https://x.com/robots.txt": (503, "down"), "https://x.com/ok": (200, "ok")})
    f = make_fetcher(web, settings)
    settings.max_retries = 0
    with pytest.raises(RobotsDisallowed):
        f.get("https://x.com/ok")


def test_user_agent_names_the_operator(settings):
    web = FakeWeb({"https://x.com/ok": (200, "ok")})
    make_fetcher(web, settings).get("https://x.com/ok")
    ua = [h["user-agent"] for _, _, h in web.log][0]
    assert "vcjobs/" in ua and "test@example.org" in ua


def test_non_http_refused(settings):
    f = make_fetcher(FakeWeb({}), settings)
    for u in ("file:///etc/passwd", "ftp://x.com/a", "javascript:alert(1)", "/relative"):
        with pytest.raises(FetchError):
            f.get(u)


def test_retry_after_then_success(settings):
    calls = {"n": 0}
    def flaky(request):
        calls["n"] += 1
        return httpx.Response(429, headers={"retry-after": "3"}) if calls["n"] == 1 else httpx.Response(200, text="done")
    sleeps = []
    f = make_fetcher(FakeWeb({"https://x.com/api": flaky}), settings, sleeps)
    assert f.get("https://x.com/api").text == "done"
    assert 3.0 in sleeps and calls["n"] == 2


def test_gives_up_after_max_retries(settings):
    settings.max_retries = 2
    web = FakeWeb({"https://x.com/api": (503, "no")})
    f = make_fetcher(web, settings, [])
    r = f.get("https://x.com/api")
    assert r.status == 503 and len(web.fetched("https://x.com/api")) == 3


def test_cache_fresh_then_conditional(settings):
    seen = []
    def page(request):
        seen.append(request.headers.get("if-none-match"))
        if request.headers.get("if-none-match") == '"v1"':
            return httpx.Response(304)
        return httpx.Response(200, text="body", headers={"etag": '"v1"'})
    web = FakeWeb({"https://x.com/p": page})
    f = make_fetcher(web, settings)
    assert not f.get("https://x.com/p").from_cache
    assert f.get("https://x.com/p").from_cache                       # fresh: no request at all
    assert len(seen) == 1
    r = f.get("https://x.com/p", ttl=0)                              # stale: conditional request, 304, body from cache
    assert r.from_cache and r.text == "body" and seen[-1] == '"v1"'


def test_one_request_per_delay_per_host(settings):
    settings.min_delay_s = 1.0
    clock = {"t": 100.0}
    web = FakeWeb({"https://x.com/a": (200, "a"), "https://x.com/b": (200, "b"), "https://y.com/c": (200, "c")})
    sleeps = []
    from vcjobs.http import Cache, Fetcher
    f = Fetcher(settings, transport=httpx.MockTransport(web), cache=Cache(), sleep=lambda s: (sleeps.append(s), clock.__setitem__("t", clock["t"] + s)),
                clock=lambda: clock["t"])
    f.get("https://x.com/a"); f.get("https://x.com/b"); f.get("https://y.com/c")
    assert any(0 < s <= 1.0 for s in sleeps)                         # second x.com request waited
    assert len(sleeps) <= 3


def test_crawl_delay_is_honoured(settings):
    settings.min_delay_s = 0.5
    web = FakeWeb({"https://x.com/robots.txt": (200, "User-agent: *\nCrawl-delay: 4\n"), "https://x.com/a": (200, "a"), "https://x.com/b": (200, "b")})
    clock = {"t": 0.0}
    sleeps = []
    from vcjobs.http import Cache, Fetcher
    f = Fetcher(settings, transport=httpx.MockTransport(web), cache=Cache(), sleep=lambda s: (sleeps.append(s), clock.__setitem__("t", clock["t"] + s)),
                clock=lambda: clock["t"])
    f.get("https://x.com/a"); f.get("https://x.com/b")
    assert max(sleeps) >= 3.9


def test_oversized_body_refused(settings):
    settings.max_bytes = 10
    f = make_fetcher(FakeWeb({"https://x.com/big": (200, "x" * 50)}), settings)
    with pytest.raises(FetchError):
        f.get("https://x.com/big")
