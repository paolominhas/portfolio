"""Copy the registry and gazetteer to the site, so the project page and the scraper agree."""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
dest = ROOT.parent.parent / "src" / "data" / "vc-jobs"
dest.mkdir(parents=True, exist_ok=True)
for n in ("funds.json", "gazetteer.json", "ai_employers.json", "fit_rules.json"):
    shutil.copyfile(ROOT / "vcjobs" / "data" / n, dest / n)
    print("copied", n, "->", dest)
