"""Job title -> function, seniority and an early-career flag. Keyword rules, first match wins.

These are heuristics. They are deliberately boring and fully listed here so you can
change them; tests/test_classify.py pins the behaviour.
"""
from __future__ import annotations

import re

EARLY = re.compile(
    r"\b(intern|interns|internship|graduate|grad scheme|new grad|new graduate|entry[- ]level|junior|apprentice|"
    r"apprenticeship|placement|trainee|working student|werkstudent|stagiaire|praktikum|praktikant|"
    r"summer analyst|visiting analyst|early[- ]career|campus)\b", re.I)

SENIORITY = [
    ("exec", re.compile(r"\b(chief|cto|ceo|cfo|coo|cmo|cpo|vp|vice president|svp|evp|head of|general manager|managing director|partner)\b", re.I)),
    ("director", re.compile(r"\b(director|principal|distinguished)\b", re.I)),
    ("lead", re.compile(r"\b(lead|staff|manager|team lead|tech lead)\b", re.I)),
    ("senior", re.compile(r"\b(senior|sr|snr)\b", re.I)),
]

FUNCTIONS = [
    ("product", re.compile(r"\b(product manager|product owner|product lead|group product|product management|technical product|head of product)\b", re.I)),
    ("design", re.compile(r"\b(designer|design lead|ux|ui|user experience|brand design|creative director|product design)\b", re.I)),
    ("data_ml", re.compile(r"\b(data scientist|data science|data engineer|data analyst|machine learning|ml|ai|research scientist|research engineer|applied scientist|analytics|quant|quantitative|nlp|computer vision|deep learning|llm)\b", re.I)),
    ("engineering", re.compile(r"\b(engineer|engineering|developer|software|backend|back end|frontend|front end|full ?stack|devops|sre|site reliability|platform|infrastructure|security engineer|mobile|ios|android|embedded|firmware|qa|sdet|architect)\b", re.I)),
    ("sales_gtm", re.compile(r"\b(sales|account executive|account manager|sdr|bdr|business development|customer success|solutions engineer|sales engineer|partnerships|growth|marketing|demand gen|content|seo|communications|pr|community|revenue)\b", re.I)),
    ("finance", re.compile(r"\b(finance|financial|accountant|accounting|controller|fp&a|treasury|tax|audit|investment|investor relations|analyst|associate, (?:investments|private))\b", re.I)),
    ("people", re.compile(r"\b(recruiter|recruiting|talent|people|hr|human resources|people partner|office manager|executive assistant|chief of staff)\b", re.I)),
    ("legal_risk", re.compile(r"\b(legal|counsel|compliance|risk|privacy|regulatory|paralegal)\b", re.I)),
    ("operations", re.compile(r"\b(operations|ops|supply chain|logistics|procurement|program manager|project manager|support|customer support|customer service|it manager|facilities)\b", re.I)),
    ("science_hw", re.compile(r"\b(scientist|physicist|chemist|biologist|laboratory|lab technician|hardware|mechanical|electrical|manufacturing|process engineer|materials|photonics|optical)\b", re.I)),
]


def classify_title(title: str) -> dict:
    t = title or ""
    early = bool(EARLY.search(t))
    seniority = "entry" if early else "unspecified"
    if not early:
        for name, rx in SENIORITY:
            if rx.search(t):
                seniority = name
                break
        else:
            seniority = "mid"
    function = "other"
    for name, rx in FUNCTIONS:
        if rx.search(t):
            function = name
            break
    return {"function": function, "seniority": seniority, "early_career": early}
