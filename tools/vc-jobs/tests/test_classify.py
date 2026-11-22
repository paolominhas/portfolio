import pytest

from vcjobs.classify import classify_title


@pytest.mark.parametrize("title,function,seniority,early", [
    ("Graduate Machine Learning Engineer", "data_ml", "entry", True),
    ("Software Engineering Intern", "engineering", "entry", True),
    ("Werkstudent Backend (m/w/d)", "engineering", "entry", True),
    ("Senior Backend Engineer", "engineering", "senior", False),
    ("Staff Software Engineer", "engineering", "lead", False),
    ("Head of Growth", "sales_gtm", "exec", False),
    ("VP Engineering", "engineering", "exec", False),
    ("Principal Data Scientist", "data_ml", "director", False),
    ("Quantitative Researcher", "data_ml", "mid", False),
    ("Product Manager, Payments", "product", "lead", False),
    ("Account Executive, EMEA", "sales_gtm", "mid", False),
    ("Junior Product Designer", "design", "entry", True),
    ("Office Manager", "people", "lead", False),
    ("Placement Software Engineer", "engineering", "entry", True),
    ("Founder's Associate", "other", "mid", False),
    ("Visiting Analyst (H1)", "finance", "entry", True),
    ("", "other", "mid", False),
])
def test_titles(title, function, seniority, early):
    r = classify_title(title)
    assert (r["function"], r["seniority"], r["early_career"]) == (function, seniority, early)


def test_word_boundaries():
    assert not classify_title("Internal Tools Engineer")["early_career"]      # 'intern' inside 'internal'
    assert not classify_title("Graduated Pricing Analyst")["early_career"]
