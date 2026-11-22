"""Command line. `vcjobs --help` lists everything; nothing touches the network except probe, run, own and doctor --live."""
from __future__ import annotations

import argparse
import json
import sys
from dataclasses import asdict
from pathlib import Path

from . import __version__
from .ats.detect import detect_ats, detect_in_page
from .config import Settings
from .export import dedupe_rows, summary, to_csv, to_json
from .geo import classify_location
from .http import FetchError, Fetcher
from .registry import find_fund, load_registry
from .store import Store


def _settings(a) -> Settings:
    s = Settings()
    if getattr(a, "data", None):
        s.data_dir = Path(a.data)
    if getattr(a, "delay", None):
        s.min_delay_s = a.delay
    return s


def cmd_funds(a):
    funds, meta = load_registry()
    for f in funds:
        if a.evidence and f.evidence != a.evidence:
            continue
        if a.base and a.base.upper() not in f.base:
            continue
        print(f"{f.id:18} {f.evidence:9} {','.join(f.base):10} {f.board_platform:9} {f.board_url or '-'}")
    print(f"\n{meta['verified_on']}: evidence levels are in README.md", file=sys.stderr)


def cmd_detect(a):
    for u in a.urls:
        d = detect_ats(u)
        print(f"{u}\n  -> {asdict(d) if d else 'no ATS recognised'}")


def cmd_geo(a):
    for s in a.strings:
        print(json.dumps({"input": s, **classify_location(s)}, ensure_ascii=False))


def cmd_probe(a):
    from .boards import list_companies, probe_board
    s = _settings(a)
    f = Fetcher(s)
    fund = find_fund(a.target)
    urls = [a.target] if a.target.startswith("http") else []
    if fund:
        if fund.board_url:
            urls = [fund.board_url]
        elif not urls:
            urls = [f"https://{h}/" for h in fund.probe_hosts]
    if not urls:
        sys.exit(f"unknown fund {a.target!r}; try `vcjobs funds` or pass a URL")
    for u in urls:
        info = probe_board(u, f)
        print(f"{u}\n  platform={info.platform} basis={info.basis} sitemaps={info.sitemaps}")
        for n in info.notes:
            print("  note:", n)
        if info.platform != "unknown":
            cs = list_companies(info, f)
            print(f"  companies listed: {len(cs)}; first: {[c.slug for c in cs[:5]]}")
            break
    print(f"requests made: {f.requests_made}; blocked by robots.txt: {len(f.blocked_by_robots)}")


def cmd_run(a):
    from .llm import AI, AnthropicClient
    from .pipeline import Pipeline, Stats
    s = _settings(a)
    store = Store(s.db_path)
    f = Fetcher(s)
    ai = None
    if a.ai:
        s.llm_enabled = True
        ai = AI(AnthropicClient(s.llm_model), s, str(s.data_dir / "llm_cache.sqlite3"))
    f.cache = type(f.cache)(str(s.data_dir / "http_cache.sqlite3"))
    p = Pipeline(f, store, ai, workers=s.workers)
    funds, _ = load_registry()
    if a.fund:
        want = set(a.fund)
        funds = [x for x in funds if x.id in want]
        if not funds:
            sys.exit("no such fund id; see `vcjobs funds`")
    else:
        funds = [x for x in funds if x.board_url]
    run_id = store.start_run(vars(a))
    stats = Stats()
    for fund in funds:
        print(f"== {fund.id}", flush=True)
        p.run_fund(fund, max_companies=a.max_companies, stats=stats)
        if a.own:
            p.run_own_careers(fund, stats)
    out = {**asdict(stats), "requests": f.requests_made, "robots_blocked": len(f.blocked_by_robots),
           "ai_calls": ai.calls if ai else 0, "ai_rejected": ai.rejected if ai else 0}
    store.finish_run(run_id, out)
    print(json.dumps({k: (v if not isinstance(v, list) else len(v)) for k, v in out.items()}, indent=1))
    for e in stats.errors[:20]:
        print("  !", e)


def cmd_export(a):
    s = _settings(a)
    store = Store(s.db_path)
    rows = dedupe_rows(store.query(regions=[r.strip().upper() for r in a.region.split(",")] if a.region else None,
                                   early_career=a.early_career))
    text = {"csv": lambda: to_csv(rows), "json": lambda: to_json(rows),
            "summary": lambda: json.dumps(summary(store), indent=1)}[a.format]()
    if a.out:
        Path(a.out).write_text(text, encoding="utf-8")
        print(f"wrote {a.out} ({len(rows)} jobs)" if a.format != "summary" else f"wrote {a.out}")
    else:
        print(text)


def cmd_search(a):
    store = Store(_settings(a).db_path)
    rows = dedupe_rows(store.query(regions=[r.strip().upper() for r in a.region.split(",")] if a.region else None,
                                   early_career=a.early_career, q=a.q or "", function=a.function or ""))
    for r in rows[: a.limit]:
        print(f"{r['company'][:24]:24} {r['title'][:52]:52} {','.join(r['regions']) or '?':8} {r['url']}")
    print(f"\n{len(rows)} jobs", file=sys.stderr)


def cmd_doctor(a):
    import importlib
    ok = True
    def line(name, good, detail="", required=True):
        nonlocal ok
        ok &= bool(good) or not required
        print(f"[{'ok' if good else ('FAIL' if required else 'skip')}] {name} {detail}")
    line("python >= 3.10", sys.version_info >= (3, 10), sys.version.split()[0])
    line("httpx importable", bool(importlib.util.find_spec("httpx")))
    funds, meta = load_registry()
    line("fund registry", len(funds) > 0, f"{len(funds)} funds, verified {meta['verified_on']}")
    line("gazetteer", classify_location("London, UK")["regions"] == ["UK"])
    s = Settings()
    line("contact set", "@" in s.contact, s.contact)
    line("AI key present (only needed for --ai)", bool(__import__("os").environ.get("ANTHROPIC_API_KEY")), "optional", required=False)
    if a.live:
        f = Fetcher(s)
        for u in ("https://boards-api.greenhouse.io/", "https://api.lever.co/", "https://api.ashbyhq.com/",
                  "https://apply.workable.com/", "https://api.smartrecruiters.com/", "https://jobs.a16z.com/"):
            try:
                r = f.get(u + "robots.txt" if u.endswith("/") else u)
                line(f"reach {u}", r.status < 500, f"HTTP {r.status}")
            except FetchError as e:
                line(f"reach {u}", False, e.reason)
    sys.exit(0 if ok else 1)


def main(argv=None):
    ap = argparse.ArgumentParser(prog="vcjobs", description="Find where VC portfolio companies list their jobs (UK, US, EU).")
    ap.add_argument("--version", action="version", version=__version__)
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("funds", help="list the fund registry"); p.add_argument("--evidence", choices=["seen", "named", "candidate"]); p.add_argument("--base"); p.set_defaults(fn=cmd_funds)
    p = sub.add_parser("detect", help="recognise an ATS from URLs (offline)"); p.add_argument("urls", nargs="+"); p.set_defaults(fn=cmd_detect)
    p = sub.add_parser("geo", help="classify location strings (offline)"); p.add_argument("strings", nargs="+"); p.set_defaults(fn=cmd_geo)
    p = sub.add_parser("probe", help="inspect one board: platform, sitemap, company count (network)"); p.add_argument("target"); p.add_argument("--delay", type=float); p.set_defaults(fn=cmd_probe)
    p = sub.add_parser("run", help="crawl boards and fetch jobs (network)")
    p.add_argument("--fund", action="append"); p.add_argument("--max-companies", type=int); p.add_argument("--ai", action="store_true", help="enable the optional AI layer (needs ANTHROPIC_API_KEY)")
    p.add_argument("--own", action="store_true", help="also fetch each fund's own careers page"); p.add_argument("--data"); p.add_argument("--delay", type=float); p.set_defaults(fn=cmd_run)
    p = sub.add_parser("export", help="write CSV / JSON / summary.json")
    p.add_argument("--format", choices=["csv", "json", "summary"], default="csv"); p.add_argument("--out"); p.add_argument("--region", help="UK,US,EU"); p.add_argument("--early-career", action="store_true"); p.add_argument("--data"); p.set_defaults(fn=cmd_export)
    p = sub.add_parser("search", help="search the local database")
    p.add_argument("q", nargs="?"); p.add_argument("--region"); p.add_argument("--early-career", action="store_true"); p.add_argument("--function"); p.add_argument("--limit", type=int, default=40); p.add_argument("--data"); p.set_defaults(fn=cmd_search)
    from .aijobs.cli import register as register_ai
    register_ai(sub)
    p = sub.add_parser("doctor", help="check the install; --live also checks the network"); p.add_argument("--live", action="store_true"); p.set_defaults(fn=cmd_doctor)

    a = ap.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()
