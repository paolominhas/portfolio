import json

import pytest

from conftest import FIX
from vcjobs.geo import classify_job_location, classify_location


def regions(s):
    return classify_location(s)["regions"]


@pytest.mark.parametrize("text,expected", [
    ("London, UK", ["UK"]), ("Edinburgh, Scotland", ["UK"]), ("Berlin, Germany", ["EU"]), ("Dublin, Ireland", ["EU"]),
    ("San Francisco, CA", ["US"]), ("New York, NY", ["US"]), ("Austin TX", ["US"]), ("Zürich, Switzerland", ["EUROPE_OTHER"]),
    ("Toronto, ON", ["OTHER"]), ("Tel Aviv, Israel", ["OTHER"]), ("Remote - US", ["US"]), ("Remote (Europe)", ["UK", "EU"]),
])
def test_plain_cases(text, expected):
    assert regions(text) == expected


@pytest.mark.parametrize("text,country", [
    ("London, ON", "CA"), ("London, Ontario, Canada", "CA"), ("Cambridge, MA", "US"), ("Cambridge, UK", "GB"),
    ("Paris, TX", "US"), ("Birmingham, AL", "US"), ("Manchester, NH", "US"), ("Berlin, DE", "DE"), ("Vancouver, BC", "CA"),
])
def test_same_name_different_place(text, country):
    assert classify_location(text)["countries"] == [country]


def test_bare_ambiguous_city_is_not_guessed():
    r = classify_location("Cambridge")
    assert r["countries"] == [] and r["ambiguous"] and r["confidence"] == "low"


def test_defaults_are_flagged_medium():
    r = classify_location("London")
    assert r["countries"] == ["GB"] and r["ambiguous"] and r["confidence"] == "medium"


def test_remote_is_independent_of_region():
    assert classify_location("Remote")["remote"] and classify_location("Remote")["regions"] == []
    r = classify_location("San Francisco, CA / New York, NY / Remote")
    assert r["remote"] and r["regions"] == ["US"] and r["confidence"] == "high"


def test_two_places_two_regions():
    assert regions("Berlin & London") == ["UK", "EU"]


def test_conflicting_parts_lower_confidence():
    r = classify_location("Berlin, France")         # a city and a country that disagree
    assert r["confidence"] == "low"


def test_georgia_is_settled_by_the_city():
    assert classify_location("Tbilisi, Georgia")["countries"] == ["GE"]
    assert classify_location("Atlanta, Georgia")["countries"] == ["US"]
    bare = classify_location("Georgia")             # bare name: US by default, but flagged
    assert bare["ambiguous"] and bare["confidence"] == "medium"


def test_unknown_and_empty():
    assert classify_location("Narnia")["confidence"] == "low"
    assert classify_location("")["regions"] == [] and classify_location(None)["regions"] == []


def test_structured_country_beats_string():
    r = classify_job_location("Cambridge", country_hint="GB")
    assert r["countries"] == ["GB"] and r["regions"] == ["UK"] and r["confidence"] == "high"
    r = classify_job_location("Remote", country_hint=None, remote_hint=True)
    assert r["remote"]


def test_fixture_file_is_current():
    """tests/fixtures/geo_cases.json is generated from this code; if it is stale the TypeScript parity check is meaningless."""
    cases = json.loads((FIX / "geo_cases.json").read_text(encoding="utf-8"))
    assert len(cases) > 80
    for c in cases:
        assert classify_location(c["input"]) == c["expected"], c["input"]
