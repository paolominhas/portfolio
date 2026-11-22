# Synthetic fixtures

Everything in this folder was written by hand to follow each vendor's *documented* response
shape. None of it is a recording of a real company's data, and the company names, jobs and
IDs are invented. They exist so the parsers can be tested with no network.

If a vendor changes its response, these files will still pass while the live service does not.
`vcjobs doctor --live` and a small `vcjobs run --max-companies 3` on your machine are the real test.

`ai_greenhouse.json` (AI-jobs tests): six invented postings at an invented company "testco". The
expected scores in tests/test_aijobs_pipeline.py were worked out by hand from data/fit_rules.json
(the arithmetic is written next to each assertion).
