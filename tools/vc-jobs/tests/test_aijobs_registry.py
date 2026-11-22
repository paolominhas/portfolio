"""The AI employer registry: structure, honesty of the evidence labels, and links into the existing detector."""
import json

from vcjobs.aijobs.registry import find_employer, load_ai_registry, verified_path
from vcjobs.ats import detect_ats

EMP, PROG, META = load_ai_registry()
IDS = {e.id for e in EMP}
EVIDENCE = {"seen", "named", "candidate"}

# Boards whose URLs appeared in search results during the build (2026-11-22): the only ones allowed to be 'seen'.
SEEN_BOARDS = {
    "anthropic": ["https://job-boards.greenhouse.io/anthropic"], "deepmind": ["https://job-boards.greenhouse.io/deepmind"],
    "xai": ["https://job-boards.greenhouse.io/xai"], "scale": ["https://job-boards.greenhouse.io/scaleai"],
    "cohere": ["https://jobs.lever.co/cohere"], "huggingface": ["https://apply.workable.com/huggingface"],
    "physicsx": ["https://job-boards.greenhouse.io/physicsx"], "isomorphic": ["https://job-boards.greenhouse.io/isomorphiclabs"],
    "wayve": ["https://job-boards.greenhouse.io/wayve"], "databricks": ["https://job-boards.greenhouse.io/databricks"],
    "perplexity": ["https://jobs.ashbyhq.com/perplexity", "https://job-boards.greenhouse.io/perplexityai"],
}


def test_ids_unique_and_fields_present():
    assert len(IDS) == len(EMP) >= 150
    for e in EMP:
        assert e.name and e.domain and e.angle and e.hq and e.offices, e.id
        assert e.category in META["categories"], e.id
        assert e.evidence in EVIDENCE, e.id
        assert e.evidence_note, e.id


def test_every_category_is_used_and_has_a_weight():
    used = {e.category for e in EMP}
    assert used == set(META["categories"])
    assert all(isinstance(v["ai_weight"], int) and 0 <= v["ai_weight"] <= 10 for v in META["categories"].values())


def test_every_board_is_recognised_by_the_existing_detector():
    for e in EMP:
        for b in e.boards:
            d = detect_ats(b)
            assert d is not None and d.platform in {"greenhouse", "lever", "ashby", "workable", "smartrecruiters", "recruitee", "personio", "pinpoint"}, (e.id, b)


def test_seen_means_seen():
    seen = {e.id: e.boards for e in EMP if e.evidence == "seen"}
    assert seen == SEEN_BOARDS            # nothing else may claim 'seen', and none of these may lose its board


def test_guessed_tokens_are_labelled_as_guesses():
    for e in EMP:
        if e.boards and e.evidence == "candidate":
            assert "guess" in e.evidence_note.lower(), e.id


def test_candidates_without_boards_are_manual():
    for e in EMP:
        assert (e.mode == "auto") == bool(e.boards)


def test_programmes_and_resources():
    assert len(PROG) >= 10 and len({p.id for p in PROG}) == len(PROG)
    for p in PROG:
        assert p.evidence in EVIDENCE and p.url.startswith("https://") and p.evidence_note
        assert p.employer in IDS or p.employer == "ai-safety", p.id
    assert all(r["url"].startswith("https://") for r in META["resources"])


def test_expected_big_names_are_present():
    for k in ("anthropic", "openai", "deepmind", "meta-ai", "microsoft-ai", "google", "nvidia", "apple", "amazon", "mistral",
              "cohere", "xai", "physicsx", "isomorphic", "wayve", "helsing", "ecmwf", "aisi", "gresearch", "cern"):
        assert k in IDS, k


def test_local_verification_overrides_evidence_and_failed_boards(tmp_path):
    verified_path(tmp_path).write_text(json.dumps({
        "openai": {"https://jobs.ashbyhq.com/openai": {"ok": True, "jobs": 5}},
        "cursor": {"https://jobs.ashbyhq.com/anysphere": {"ok": False, "error": "HTTP 404"}}}))
    emp, _, _ = load_ai_registry(tmp_path)
    by = {e.id: e for e in emp}
    assert by["openai"].evidence == "verified"
    assert by["cursor"].evidence == "candidate" and by["cursor"].failed_boards == ["https://jobs.ashbyhq.com/anysphere"]


def test_find_employer():
    assert find_employer("Anthropic", EMP).id == "anthropic"
    assert find_employer("nope", EMP) is None
