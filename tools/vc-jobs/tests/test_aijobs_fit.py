"""Fit score: every expected number below was added up by hand from data/fit_rules.json."""
import pytest

from vcjobs.aijobs.fit import access_for, band_for, score_job


def test_new_grad_ml_masters_physics_scores_80():
    f = score_job("Machine Learning Engineer, New Grad", "MSc in Physics, Mathematics or related. Python, PyTorch.", ai_weight=10)
    # ml-ai 22 + early title 25 + master's 8 + maths/physics (physics, mathematics) 6+3 + code (python, pytorch) 4+2 + AI employer 10
    assert (f.score, f.band, f.family) == (80, "strong", "ml-ai")
    assert "+25 early-career title" in f.signals and "+8 mentions a master's" in f.signals


def test_senior_phd_required_six_years_floors_at_zero():
    f = score_job("Senior Research Scientist", "PhD required. 6+ years of experience.", ai_weight=10)
    # research 26 - 25 (6 years) - 25 (PhD required) - 30 (senior) + 10 = -44 -> clipped to 0
    assert f.score == 0 and f.band == "skip"
    assert {"PhD stated as required", "senior-level title"} <= set(f.flags)


def test_non_technical_is_capped_at_ten():
    f = score_job("Technical Recruiter, Research", "Source candidates.", ai_weight=10)
    assert f.family == "non-technical" and f.score == 10 and f.band == "skip"


def test_no_family_is_capped_at_24():
    f = score_job("Mystery Role", "MSc in physics, python, new grad, graduate programme.", ai_weight=10)
    assert f.family == "other" and f.score == 24 and f.band == "skip"


def test_residency_title():
    f = score_job("Research Engineer, Residency", "Strong Python and maths. MSc or equivalent.", ai_weight=10)
    # research 26 + residency 20 + master's 8 + maths 6 + python 4 + 10
    assert f.score == 74


def test_intern_is_flagged_and_gets_small_credit():
    f = score_job("Machine Learning Intern", "", ai_weight=0)
    assert f.score == 22 + 8
    assert any("internship" in x for x in f.flags)


def test_years_range_uses_the_minimum_and_needs_experience_nearby():
    assert score_job("Research Engineer", "3-5 years of experience required.").score == 26 - 12
    assert score_job("Research Engineer", "We were founded 7 years ago.").score == 26   # no 'experience' nearby


def test_two_years_or_less_is_a_small_plus():
    # '1-2 years' is also early-career wording in the description (+10), so: 26 + 10 + 4
    assert score_job("Research Engineer", "1-2 years of experience.").score == 40
    assert score_job("Research Engineer", "2 years of experience.").score == 26 + 4


def test_phd_preferred_is_a_small_minus_and_phd_in_title_a_big_one():
    assert score_job("Research Engineer", "PhD preferred.").score == 26 - 3
    assert score_job("Research Engineer (PhD)", "").score == 26 - 25


def test_department_can_supply_the_family_at_a_discount():
    f = score_job("Engineer", "", department="Machine Learning")
    # title 'Engineer' -> software 10 beats nothing; department ml-ai is only used when the title is silent
    assert f.family == "software" and f.score == 10


def test_data_scientist_is_data_not_research():
    assert score_job("Data Scientist", "").family == "data"


def test_terms_need_whole_word_matches():
    assert score_job("Research Engineer", "trusty rustic cabin").score == 26      # 'rust' inside words does not count
    assert score_job("Research Engineer", "We use C++ daily.").score == 26 + 4    # symbol-ending term works


def test_score_is_clipped_to_100():
    desc = "new grad. MSc. physics mathematics statistics probability. python pytorch jax cuda. 0-2 years of experience."
    assert score_job("Graduate Research Scientist", desc, ai_weight=10).score <= 100


def test_bands():
    assert [band_for(x) for x in (0, 24, 25, 44, 45, 64, 65, 100)] == ["skip", "skip", "stretch", "stretch", "good", "good", "strong", "strong"]


@pytest.mark.parametrize("regions,countries,remote,label", [
    (["UK"], ["GB"], False, "open"),
    (["EU"], ["DE"], False, "open"),
    (["US", "UK"], ["US", "GB"], False, "open"),          # one UK location is enough
    (["EUROPE_OTHER"], ["CH"], False, "check"),
    (["US"], ["US"], False, "sponsorship"),
    (["OTHER"], ["JP"], False, "sponsorship"),
    ([], [], True, "check"),
    ([], [], False, "check"),
])
def test_access(regions, countries, remote, label):
    assert access_for(regions, countries, remote)[0] == label
