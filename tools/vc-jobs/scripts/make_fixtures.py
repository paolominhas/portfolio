"""Regenerate the cross-language parity fixtures from the Python reference implementations.

    python scripts/make_fixtures.py

The TypeScript ports on the project page (src/lib/vc-jobs/*.ts) are tested against these files
by scripts/check_ts_parity.mjs, so the in-browser demos cannot drift from the scraper.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from vcjobs.ats.detect import detect_ats  # noqa: E402
from vcjobs.aijobs.fit import access_for, score_job  # noqa: E402
from vcjobs.geo import classify_job_location, classify_location  # noqa: E402
from vcjobs.robots import parse  # noqa: E402

GEO_INPUTS = [
    "London, UK", "London, England, United Kingdom", "London", "London, ON", "London, Ontario, Canada", "Greater London Area",
    "Cambridge", "Cambridge, MA", "Cambridge, UK", "Cambridge, Massachusetts, USA", "Oxford, UK", "Edinburgh, Scotland",
    "Manchester", "Manchester, NH", "Birmingham, AL", "Birmingham, UK", "Belfast, Northern Ireland", "Cardiff, Wales",
    "Paris", "Paris, France", "Paris, TX", "Berlin, DE", "Berlin, Germany", "Munich or Berlin", "München, Deutschland",
    "Dublin", "Dublin, Ireland", "Amsterdam, NL", "Amsterdam, the Netherlands", "Stockholm, Sweden", "Copenhagen, Denmark",
    "Madrid, Spain", "Barcelona", "Lisbon, Portugal", "Milan, Italy", "Warsaw, Poland", "Kraków, Polska", "Vienna, Austria",
    "Zürich, Switzerland", "Oslo, Norway", "Tel Aviv, Israel", "Remote", "Remote - US", "Remote (UK)", "Remote - Europe",
    "Remote (Europe)", "EMEA", "EU", "Worldwide", "Anywhere", "Hybrid - London", "London (Hybrid)", "London / Remote",
    "San Francisco, CA", "San Francisco, CA / New York, NY / Remote", "San Francisco Bay Area", "New York, NY", "New York City",
    "Austin TX", "Austin, Texas", "Seattle, WA, USA", "Boston, MA", "Washington, DC", "Washington", "Wilmington, DE",
    "Portland", "Springfield", "Toronto, ON", "Vancouver", "Vancouver, BC", "Sydney, Australia", "Singapore", "Bangalore, India",
    "Tbilisi, Georgia", "Atlanta, Georgia", "Georgia", "Tbilisi", "DE", "CA", "US", "UK", "GB", "United States", "USA", "United Kingdom", "England", "Scotland",
    "London UK", "Berlin Germany", "Remote, Germany", "Berlin & London", "Paris + Remote", "Narnia", "", "   ",
    "Newcastle upon Tyne, UK", "Reading, UK", "Bath, England", "Valencia, Spain", "Athens, Greece", "Rome, Italy",
    "Kyiv, Ukraine", "Istanbul, Turkey", "Dubai, UAE", "Mexico City, Mexico", "Sao Paulo, Brazil", "São Paulo",
]

ROBOTS = [
    ("User-agent: *\nDisallow: /private/\nAllow: /private/open\n", "vcjobs/0.1", [
        "https://x.com/", "https://x.com/private/", "https://x.com/private/a", "https://x.com/private/open", "https://x.com/private/open/x", "https://x.com/public"]),
    ("User-agent: vcjobs\nDisallow: /nope\n\nUser-agent: *\nDisallow: /\n", "vcjobs/0.1 (+https://example.org)", [
        "https://x.com/", "https://x.com/nope", "https://x.com/nope/a", "https://x.com/ok"]),
    ("User-agent: *\nDisallow: /*.json$\nDisallow: /tmp*/\nAllow: /tmp-ok/\n", "vcjobs/0.1", [
        "https://x.com/a.json", "https://x.com/a.json?x=1", "https://x.com/a.jsonx", "https://x.com/tmp1/x", "https://x.com/tmp-ok/x", "https://x.com/tmpx"]),
    ("User-agent: a\nUser-agent: vcjobs\nDisallow: /shared\n", "vcjobs/0.1", ["https://x.com/shared", "https://x.com/other"]),
    ("User-agent: *\nDisallow:\n", "vcjobs/0.1", ["https://x.com/anything"]),
    ("User-agent: *\nDisallow: /\nAllow: /\n", "vcjobs/0.1", ["https://x.com/anything"]),
    ("# comment only\n", "vcjobs/0.1", ["https://x.com/anything"]),
    ("User-agent: *\nDisallow: /search\nCrawl-delay: 5\n", "vcjobs/0.1", ["https://x.com/search?q=1", "https://x.com/searching", "https://x.com/s"]),
]

DETECT = [
    "https://job-boards.greenhouse.io/atomico/jobs/8413069002", "https://boards.greenhouse.io/embed/job_board?for=a16z",
    "https://boards.greenhouse.io/embed/job_board/js?for=zed", "https://job-boards.eu.greenhouse.io/eqtpartners/jobs/4907085101",
    "https://boards-api.greenhouse.io/v1/boards/acme/jobs", "https://jobs.lever.co/acme/123", "https://jobs.eu.lever.co/foo",
    "https://api.lever.co/v0/postings/acme?mode=json", "https://jobs.ashbyhq.com/linear", "https://jobs.ashbyhq.com/some%20co",
    "https://apply.workable.com/baldertoncapital/", "https://apply.workable.com/api/v1/widget/accounts/acme", "https://acme.workable.com/",
    "https://jobs.smartrecruiters.com/AcmeCo/743999", "https://careers.smartrecruiters.com/AcmeCo", "https://creandum.recruitee.com/o/marketing-lead",
    "https://www.recruitee.com/", "https://acme.jobs.personio.de/job/501", "https://acme.jobs.personio.com/", "https://acme.pinpointhq.com/postings.json",
    "https://example.com/careers", "https://example.com/", "", "not a url", "https://boards.greenhouse.io/embed/job_board",
    "https://apply.workable.com/api/v1/accounts", "https://jobs.lever.co/",
]

# Invented job ads (not real postings) that exercise every rule in data/fit_rules.json. (title, department, description, ai_weight)
FIT = [
    ("Machine Learning Engineer, New Grad", "Research", "MSc in Physics, Mathematics or related. Python, PyTorch.", 10),
    ("Senior Research Scientist", "", "PhD required. 6+ years of experience.", 10),
    ("Technical Recruiter, Research", "People", "Source candidates.", 10),
    ("Research Engineer, Residency", "", "Strong Python and maths. MSc or equivalent.", 10),
    ("Machine Learning Intern", "", "", 0),
    ("Research Engineer", "", "3-5 years of experience required.", 0),
    ("Research Engineer", "", "We were founded 7 years ago.", 0),
    ("Research Engineer", "", "1-2 years of experience.", 0),
    ("Research Engineer", "", "PhD preferred.", 0),
    ("Research Engineer (PhD)", "", "", 0),
    ("Engineer", "Machine Learning", "", 0),
    ("Associate", "Machine Learning", "Python.", 0),
    ("Data Scientist", "", "Statistics and Python. Bachelor's degree.", 3),
    ("Applied Scientist, Weather", "", "Physics, numerical methods, differential equations. Master's or PhD. Fortran or Python.", 10),
    ("Performance Engineer, CUDA kernels", "", "C++ and CUDA. Linear algebra. Entry-level welcome. 0-2 years of experience.", 10),
    ("Staff Software Engineer, Inference", "", "8+ years of experience building distributed systems.", 10),
    ("Head of Research", "", "", 10),
    ("Director, Applied AI", "", "", 10),
    ("Quantitative Researcher", "", "PhD or Master's in a numerate subject. Python. Probability and statistics.", 3),
    ("Graduate Quantitative Developer", "", "Bachelor's in mathematics or physics. C++ or Python.", 3),
    ("Forward Deployed Engineer", "", "Python. Customer-facing. 2 years of experience.", 8),
    ("Software Engineer, Infrastructure", "", "Build systems in Rust and Python.", 10),
    ("AI Safety Research Fellow", "", "Interpretability or evaluations. Strong mathematics. Fellowship programme.", 10),
    ("Research Scientist, Alignment", "", "Must have a PhD. Python.", 10),
    ("Research Scientist, Interpretability", "", "This role requires a PhD in a relevant field. 4 years of experience.", 10),
    ("Mystery Role", "", "MSc in physics, python, new grad, graduate programme.", 10),
    ("Product Manager, ML", "", "Python helpful.", 10),
    ("Account Executive", "Sales", "", 10),
    ("Research Engineer", "", "trusty rustic cabin; we use C++ daily; Python3 too.", 0),
    ("Machine Learning Engineer", "", "Recent graduates welcome. Bachelor's or Master's. Experience with JAX or TensorFlow. 1 to 2 years of experience.", 6),
    ("Member of Technical Staff", "", "Strong maths and Python. 10+ years of experience.", 10),
    ("Computational Physicist", "", "MSc physics. Simulation. Python. Graduate scheme.", 4),
    ("Research Software Engineer", "", "Scientific computing, numpy, statistics. Master's.", 4),
    ("Software Engineer, Platform", "", "", 8),
    ("Deep Learning Engineer", "", "Graduate programme. Master's. Python.", 0),
    ("Senior Staff Machine Learning Engineer", "", "", 10),
    ("Lead Data Scientist", "", "", 3),
    ("Junior Data Scientist", "", "Python. Statistics. Master's.", 3),
]
ACCESS_LOCS = ["London, UK", "Paris, France", "San Francisco, CA", "Remote", "Remote - US", "Zurich, Switzerland", "Oslo, Norway",
               "London / New York", "Tokyo, Japan", "Bangalore, India", "Berlin or Remote", "Toronto, ON", "Singapore", "", "Narnia"]

out = ROOT / "tests" / "fixtures"
fit = [{"title": t, "department": d, "description": desc, "ai_weight": w, "expected": score_job(t, desc, d, ai_weight=w).as_dict()}
       for t, d, desc, w in FIT]
(out / "fit_cases.json").write_text(json.dumps(fit, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
acc = []
for loc in ACCESS_LOCS:
    g = classify_job_location(loc, None, None)
    acc.append({"location": loc, "regions": g["regions"], "countries": g["countries"], "remote": g["remote"],
                "expected": list(access_for(g["regions"], g["countries"], g["remote"]))})
(out / "access_cases.json").write_text(json.dumps(acc, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
geo = [{"input": s, "expected": classify_location(s)} for s in GEO_INPUTS]
(out / "geo_cases.json").write_text(json.dumps(geo, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
rob = []
for text, agent, urls in ROBOTS:
    r = parse(text)
    rob.append({"robots": text, "agent": agent, "cases": [{"url": u, "allowed": r.allowed(agent, u)} for u in urls],
                "crawl_delay": r.crawl_delay(agent)})
(out / "robots_cases.json").write_text(json.dumps(rob, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
det = []
for u in DETECT:
    d = detect_ats(u)
    det.append({"url": u, "expected": None if d is None else {"platform": d.platform, "token": d.token, "region": d.region}})
(out / "detect_cases.json").write_text(json.dumps(det, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
print(len(fit), "fit,", len(acc), "access,", len(geo), "geo,", sum(len(x["cases"]) for x in rob), "robots,", len(det), "detect cases")
