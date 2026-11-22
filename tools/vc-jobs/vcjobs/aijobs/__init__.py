"""The "AI jobs for me" section: employers that hire people who can code and have maths or physics to MSc level.

  registry.py   data/ai_employers.json -> Employer / Programme objects, with evidence tiers
  fit.py        a transparent points score for one job (rules in data/fit_rules.json)
  store.py      the ai_jobs table (same SQLite file as the VC-jobs tables)
  pipeline.py   fetch each employer's job board with the existing ATS adapters, score, store
  export.py     CSV / JSON / site summary
"""
