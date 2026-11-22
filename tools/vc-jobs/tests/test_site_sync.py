"""The project page ships copies of the registry and gazetteer. They must match the scraper's."""
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT.parent.parent / "src" / "data" / "vc-jobs"


@pytest.mark.skipif(not SITE.exists(), reason="site files not present next to tools/")
@pytest.mark.parametrize("name", ["funds.json", "gazetteer.json", "ai_employers.json", "fit_rules.json"])
def test_site_copy_matches_package(name):
    assert (SITE / name).read_bytes() == (ROOT / "vcjobs" / "data" / name).read_bytes(), \
        f"run scripts/sync_site_data.py: src/data/vc-jobs/{name} is out of date"
