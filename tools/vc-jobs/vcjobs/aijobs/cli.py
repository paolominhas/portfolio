"""`vcjobs ai ...` commands. Registered into the main parser by vcjobs/cli.py."""
from __future__ import annotations

import json
import sys
import time
from dataclasses import asdict
from pathlib import Path

from ..config import Settings
from ..http import Fetcher
from ..store import Store
from .export import registry_summary, to_csv, to_json
from .fit import access_for, score_job
from .pipeline import AiPipeline, AiStats
from .registry import find_employer, load_ai_registry, verified_path
from .store import AiStore

TRUSTED = ("seen", "named", "verified")


def _settings(a) -> Settings:
    s = Settings()
    if getattr(a, "data", None):
        s.data_dir = Path(a.data)
    if getattr(a, "delay", None):
        s.min_delay_s = a.delay
    return s


def _csv(v):
    return [x.strip() for x in v.split(",") if x.strip()] if v else None


def _pick(a, employers):
    if a.employer:
        out = []
        for k in a.employer:
            e = find_employer(k, employers)
            if e is None:
                sys.exit(f"no such employer id: {k}; see `vcjobs ai employers`")
            out.append(e)
        return out
    return employers


def cmd_employers(a):
    employers, _, meta = load_ai_registry(_settings(a).data_dir)
    rows = [e for e in employers
            if (not a.category or e.category == a.category) and (not a.evidence or e.evidence == a.evidence)
            and (not a.auto or e.boards)]
    for e in rows:
        print(f"{e.id:22} {e.category:18} {e.evidence:9} {e.mode:6} {e.hq:3} {e.name}")
    print(f"\n{len(rows)} of {len(employers)} employers (registry checked {meta['verified_on']}; see evidence_levels in the JSON)", file=sys.stderr)


def cmd_programmes(a):
    _, programmes, _ = load_ai_registry()
    for p in programmes:
        print(f"{p.kind:10} {p.evidence:9} {p.name}\n           {p.where} | {p.window}\n           {p.url}")


def cmd_resources(a):
    _, _, meta = load_ai_registry()
    for r in meta["resources"]:
        print(f"{r['name']}\n  {r['url']}\n  {r['note']}")
    print("\nThese are listed for you to open yourself. The scraper does not crawl them.", file=sys.stderr)


def cmd_score(a):
    desc = Path(a.file).read_text(encoding="utf-8") if a.file else (a.desc or "")
    _, _, meta = load_ai_registry()
    weight = meta["categories"].get(a.category, {}).get("ai_weight", 0)
    fit = score_job(a.title, desc, a.dept or "", ai_weight=weight)
    print(f"{fit.score}/100  {fit.band}  family={fit.family}")
    for s in fit.signals:
        print("  ", s)
    for f in fit.flags:
        print("  !", f)
    if a.location:
        from ..geo import classify_job_location
        g = classify_job_location(a.location, None, None)
        label, note = access_for(g["regions"], g["countries"], g["remote"])
        print(f"access: {label} ({note})")


def _pipeline(a, s: Settings):
    f = Fetcher(s)
    f.cache = type(f.cache)(str(s.data_dir / "http_cache.sqlite3"))
    store = Store(s.db_path)
    return f, store, AiPipeline(f, store)


def cmd_verify(a):
    s = _settings(a)
    employers, _, _ = load_ai_registry(s.data_dir)
    f, _, p = _pipeline(a, s)
    chosen = [e for e in _pick(a, employers) if e.boards]
    result: dict[str, dict] = {}
    bad = 0
    for e in chosen:
        for r in p.verify(e):
            result.setdefault(e.id, {})[r.board] = {"ok": r.ok, "jobs": r.jobs, "error": r.error, "on": time.strftime("%Y-%m-%d")}
            bad += not r.ok
            print(f"[{'ok' if r.ok else 'FAIL'}] {e.id:20} {r.jobs:5} jobs  {r.board}  {r.error}", flush=True)
    print(f"\n{sum(len(v) for v in result.values()) - bad} boards answered, {bad} did not. requests: {f.requests_made}")
    if a.save:
        vp = verified_path(s.data_dir)
        vp.parent.mkdir(parents=True, exist_ok=True)
        old = json.loads(vp.read_text(encoding="utf-8")) if vp.exists() else {}
        old.update(result)
        vp.write_text(json.dumps(old, indent=1), encoding="utf-8")
        print(f"saved {vp}: boards that answered become 'verified'; dead ones are skipped by `ai run`")


def cmd_run(a):
    s = _settings(a)
    employers, _, _ = load_ai_registry(s.data_dir)
    f, store, p = _pipeline(a, s)
    chosen = _pick(a, employers)
    if not a.employer and not a.include_candidates:
        chosen = [e for e in chosen if e.evidence in TRUSTED or not e.boards]
    stats = AiStats()
    run_id = store.start_run({"ai": True, **vars(a)})
    for e in chosen:
        if e.boards:
            print(f"== {e.id}", flush=True)
        p.run_employer(e, stats)
    if a.from_funds:
        n = p.rescore_funds()
        print(f"scored {n} VC-portfolio jobs from titles (title-only)")
    out = {**asdict(stats), "requests": f.requests_made, "robots_blocked": len(f.blocked_by_robots)}
    store.finish_run(run_id, out)
    print(json.dumps({k: (v if not isinstance(v, list) else len(v)) for k, v in out.items()}, indent=1))
    for e in stats.errors[:25]:
        print("  !", e)
    print(f"{len(stats.skipped_manual)} employers have no scrapeable board: open them with `vcjobs ai employers`", file=sys.stderr)


def _query(a, store: Store):
    return AiStore(store).query(min_score=a.min_score, access=_csv(a.access), category=a.category or "", q=getattr(a, "q", "") or "",
                                region=[x.upper() for x in _csv(a.region) or []] or None, limit=getattr(a, "limit", 0) or 0)


def cmd_search(a):
    rows = _query(a, Store(_settings(a).db_path))
    for r in rows:
        print(f"{r['score']:3} {r['band']:7} {r['access']:11} {r['employer'][:22]:22} {r['title'][:56]:56} {r['location'][:24]:24} {r['url']}")
    print(f"\n{len(rows)} jobs", file=sys.stderr)


def cmd_export(a):
    s = _settings(a)
    if a.format == "summary":
        employers, programmes, meta = load_ai_registry(s.data_dir)
        text = json.dumps(registry_summary(employers, programmes, meta), indent=1)
    else:
        rows = _query(a, Store(s.db_path))
        text = to_csv(rows) if a.format == "csv" else to_json(rows)
    if a.out:
        Path(a.out).write_text(text, encoding="utf-8")
        print(f"wrote {a.out}")
    else:
        print(text)


def register(sub):
    p = sub.add_parser("ai", help="AI jobs for a coding graduate with maths/physics to MSc level")
    s = p.add_subparsers(dest="ai_cmd", required=True)

    def add(name, fn, help_):
        q = s.add_parser(name, help=help_)
        q.set_defaults(fn=fn)
        return q

    q = add("employers", cmd_employers, "list the AI employer registry (offline)")
    q.add_argument("--category"); q.add_argument("--evidence", choices=["seen", "named", "candidate", "verified"]); q.add_argument("--auto", action="store_true", help="only employers with a scrapeable board"); q.add_argument("--data")
    add("programmes", cmd_programmes, "list residencies, fellowships and new-grad programmes (offline)")
    add("resources", cmd_resources, "list job boards to browse yourself (offline)")
    q = add("score", cmd_score, "score one job ad against the fit rules (offline)")
    q.add_argument("title"); q.add_argument("--desc"); q.add_argument("--file", help="text file holding the job description"); q.add_argument("--dept")
    q.add_argument("--category", default="applied-ai"); q.add_argument("--location")
    q = add("verify", cmd_verify, "check that each listed board answers (network)")
    q.add_argument("--employer", action="append"); q.add_argument("--save", action="store_true"); q.add_argument("--data"); q.add_argument("--delay", type=float)
    q = add("run", cmd_run, "fetch and score jobs from every scrapeable employer (network)")
    q.add_argument("--employer", action="append"); q.add_argument("--include-candidates", action="store_true", help="also try boards whose token is only a guess")
    q.add_argument("--from-funds", action="store_true", help="also score the VC-portfolio jobs already in the database (titles only)")
    q.add_argument("--data"); q.add_argument("--delay", type=float)
    for name, fn, h in (("search", cmd_search, "search scored jobs"), ("export", cmd_export, "write CSV / JSON / registry summary")):
        q = add(name, fn, h)
        if name == "search":
            q.add_argument("q", nargs="?"); q.add_argument("--limit", type=int, default=40)
        else:
            q.add_argument("--format", choices=["csv", "json", "summary"], default="csv"); q.add_argument("--out")
        q.add_argument("--min-score", type=int, default=45, help="45 = 'good' band and above")
        q.add_argument("--access", help="open,check,sponsorship"); q.add_argument("--category"); q.add_argument("--region", help="UK,US,EU,...")
        q.add_argument("--data")
