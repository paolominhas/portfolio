"""Fetch -> score -> store, against the synthetic Greenhouse board (tests/fixtures/synthetic/ai_greenhouse.json)."""
import json

from conftest import FakeWeb, make_fetcher, syn
from vcjobs.aijobs.export import to_csv, to_json
from vcjobs.aijobs.pipeline import AiPipeline, AiStats
from vcjobs.aijobs.registry import Employer
from vcjobs.ats.adapters import ADAPTERS, with_desc_chars
from vcjobs.ats.detect import detect_ats
from vcjobs.models import RawJob

API = "https://boards-api.greenhouse.io/v1/boards/testco/jobs?content=true"
EMP = Employer(id="testco", name="Test Co", category="frontier-lab", hq="UK", offices=["London"], angle="x", domain="testco.example",
               boards=["https://job-boards.greenhouse.io/testco"], evidence="seen", evidence_note="synthetic")


def pipeline(settings, store, body=None, status=200):
    web = FakeWeb({API: (status, body if body is not None else syn("ai_greenhouse.json"))})
    return AiPipeline(make_fetcher(web, settings), store), web


def test_scores_and_access_for_every_job(settings, store):
    p, _ = pipeline(settings, store)
    stats = AiStats()
    p.run_employer(EMP, stats)
    assert stats.jobs == 6 and stats.boards_ok == 1 and stats.new_jobs == 6
    rows = {r["external_id"]: r for r in p.ai.query(open_only=False)}
    # 9001: ml-ai 22 + new grad 25 + master's 8 + physics/maths 9 + python/pytorch 6 + '0-2 years' 4 + AI 10
    assert rows["9001"]["score"] == 84 and rows["9001"]["band"] == "strong" and rows["9001"]["access"] == "open"
    # 9002: research 26 - 25 (6+ years) - 25 (PhD required) - 30 (senior) + 10 = -44 -> 0
    assert rows["9002"]["score"] == 0 and rows["9002"]["access"] == "sponsorship"
    # 9003: recruiter -> non-technical, capped at 10
    assert rows["9003"]["score"] == 10 and rows["9003"]["family"] == "non-technical" and rows["9003"]["access"] == "open"
    # 9004: research 26 + master's 8 + maths/physics (4 hits, capped) 12 + python/c++ 6 - 12 (3+ years) + 10 = 50; Zurich -> check
    assert rows["9004"]["score"] == 50 and rows["9004"]["band"] == "good" and rows["9004"]["access"] == "check"
    # 9005: software 10 + rust/python 6 + AI 10 = 26; remote with no country -> check
    assert rows["9005"]["score"] == 26 and rows["9005"]["band"] == "stretch" and rows["9005"]["access"] == "check"
    # 9006: research 26 + master's 8 + physics 6 + python 4 + 10 = 54 (needs text beyond 600 characters, see next test)
    assert rows["9006"]["score"] == 54 and rows["9006"]["confidence"] == "full-text"


def test_default_adapters_would_have_missed_the_long_description():
    body = syn("ai_greenhouse.json")
    det = detect_ats("https://job-boards.greenhouse.io/testco")
    short = {j.external_id: j for j in ADAPTERS["greenhouse"].parse(body, det).jobs}["9006"]
    long = {j.external_id: j for j in with_desc_chars(4000)["greenhouse"].parse(body, det).jobs}["9006"]
    assert "Master's" not in short.description and len(short.description) == 600
    assert "Master's in Physics" in long.description
    assert ADAPTERS["greenhouse"].desc_chars == 600     # the VC-jobs pipeline is unchanged


def test_second_run_updates_and_missing_jobs_close(settings, store):
    p, _ = pipeline(settings, store)
    p.run_employer(EMP, AiStats())
    data = json.loads(syn("ai_greenhouse.json"))
    data["jobs"] = [j for j in data["jobs"] if j["id"] != 9005]
    p2 = AiPipeline(make_fetcher(FakeWeb({API: (200, json.dumps(data))}), settings), store)
    stats = AiStats()
    p2.run_employer(EMP, stats)
    assert stats.new_jobs == 0 and stats.closed_jobs == 1
    assert {r["external_id"] for r in p2.ai.query(open_only=True)} == {"9001", "9002", "9003", "9004", "9006"}


def test_dead_board_is_reported_not_raised(settings, store):
    p, _ = pipeline(settings, store, body="nope", status=404)
    stats = AiStats()
    p.run_employer(EMP, stats)
    assert stats.boards_failed == 1 and stats.jobs == 0 and "HTTP 404" in stats.errors[0]


def test_garbage_body_is_reported_not_raised(settings, store):
    p, _ = pipeline(settings, store, body="<html>not json</html>")
    stats = AiStats()
    p.run_employer(EMP, stats)
    assert stats.boards_failed == 1 and stats.errors


def test_manual_employers_are_listed_not_fetched(settings, store):
    p, web = pipeline(settings, store)
    manual = Employer(id="m", name="M", category="big-tech-ai", hq="US", offices=[], angle="x", domain="m.example")
    stats = AiStats()
    p.run_employer(manual, stats)
    assert stats.skipped_manual == ["m"] and web.log == []


def test_failed_boards_from_a_local_verify_are_skipped(settings, store):
    p, web = pipeline(settings, store)
    e = Employer(**{**EMP.__dict__, "failed_boards": list(EMP.boards)})
    p.run_employer(e, AiStats())
    assert web.log == []


def test_verify_reports_counts(settings, store):
    p, _ = pipeline(settings, store)
    r = p.verify(EMP)
    assert [(x.ok, x.jobs) for x in r] == [(True, 6)]
    p2, _ = pipeline(settings, store, body="x", status=404)
    assert p2.verify(EMP)[0].ok is False


def test_only_get_requests(settings, store):
    p, web = pipeline(settings, store)
    p.run_employer(EMP, AiStats())
    assert {m for m, _, _ in web.log} == {"GET"}


def test_rescore_funds_uses_titles_only(settings, store):
    from vcjobs.models import Job
    base = dict(company="Acme", company_slug="acme", fund_ids=["f"], source="greenhouse", url="https://x", location="London, UK",
                countries=["GB"], regions=["UK"], remote=False, geo_confidence="high", department="")
    jobs = [Job(key="k1", external_id="1", title="Machine Learning Engineer", **base),
            Job(key="k2", external_id="2", title="Account Executive", **base),
            Job(key="k3", external_id="3", title="Software Engineer", **base)]
    store.upsert_jobs(jobs, {})
    p = AiPipeline(make_fetcher(FakeWeb({}), settings), store)
    n = p.rescore_funds()
    rows = p.ai.query(open_only=False)
    assert n == 1 and rows[0]["title"] == "Machine Learning Engineer" and rows[0]["confidence"] == "title-only"
    assert rows[0]["category"] == "vc-portfolio" and rows[0]["score"] == 22 and rows[0]["access"] == "open"   # ml-ai 22, no AI weight


def test_exports(settings, store):
    p, _ = pipeline(settings, store)
    p.run_employer(EMP, AiStats())
    rows = p.ai.query(min_score=45)
    assert [r["external_id"] for r in rows] == ["9001", "9006", "9004"]          # score order: 84, 54, 50
    assert to_csv(rows).splitlines()[0].startswith("score,band,access")
    assert json.loads(to_json(rows))[0]["signals"]


def test_filters(settings, store):
    p, _ = pipeline(settings, store)
    p.run_employer(EMP, AiStats())
    assert [r["external_id"] for r in p.ai.query(access=["open"], min_score=1)] == ["9001", "9003"]
    assert [r["external_id"] for r in p.ai.query(q="research", min_score=0)] == ["9006", "9004", "9003", "9002"]


def test_raw_job_without_description_is_title_only():
    from vcjobs.aijobs.pipeline import to_ai_job
    j = to_ai_job(RawJob(source="ashby", external_id="1", title="Research Engineer", url="u", location="London"), EMP, 10)
    assert j.confidence == "title-only" and j.score == 36
