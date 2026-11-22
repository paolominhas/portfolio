"""
Tests for analyse_stripe.py.

EVERY ROW BELOW IS SYNTHETIC. The names, dates and amounts are invented for the test
and are not EUCO's sales. The expected numbers are written out by hand from the rows
(see the comments), not produced by running the script.
"""
import csv
import io
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import analyse_stripe as a  # noqa: E402

HEADER = ["id", "Type", "Amount", "Fee", "Net", "Currency", "Created (UTC)", "Description", "metadata[event_id]", "customer_email"]


def csv_text(rows, header=HEADER):
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(header)
    w.writerows(rows)
    return buf.getvalue()


def load(rows, header=HEADER):
    reader = csv.DictReader(io.StringIO(csv_text(rows, header)))
    return [dict(r) for r in reader], list(reader.fieldnames)


EVENTS = {"evtA": {"label": "Synthetic Concert A", "date": "2026-03-07"}}

# Hand-calculated expectations for ROWS:
#   sales: 12.00 + 12.00 + 8.00 = 32.00 gross; fees 0.50 + 0.50 + 0.40 = 1.40; net 30.60
#   one refund of 8.00; one payout of 25.00 and one stripe_fee row are set aside
#   lead times to a 19:30 concert on 2026-03-07 (London = UTC in March):
#     sale 1: 2026-03-06 19:30 -> 1.0 day;  sale 2: 2026-03-07 10:30 -> 0.375 days;  sale 3: 2026-02-21 19:30 -> 14 days
ROWS = [
    ["ch_1", "charge", "12.00", "0.50", "11.50", "gbp", "2026-03-06 19:30:00", "Ticket", "evtA", "a@example.invalid"],
    ["ch_2", "charge", "12.00", "0.50", "11.50", "gbp", "2026-03-07 10:30:00", "Ticket", "evtA", "b@example.invalid"],
    ["ch_3", "charge", "8.00", "0.40", "7.60", "gbp", "2026-02-21 19:30:00", "Concession", "evtA", "c@example.invalid"],
    ["re_1", "refund", "-8.00", "0.00", "-8.00", "gbp", "2026-02-22 09:00:00", "Refund", "evtA", "c@example.invalid"],
    ["po_1", "payout", "-25.00", "0.00", "-25.00", "gbp", "2026-03-09 09:00:00", "STRIPE PAYOUT", "", ""],
    ["fee_1", "stripe_fee", "-1.00", "0.00", "-1.00", "gbp", "2026-03-09 09:00:00", "Billing", "", ""],
]


def test_totals_by_hand():
    rows, header = load(ROWS)
    r = a.analyse(rows, header, EVENTS)
    t = r["totals"]
    assert t["payments"] == 3
    assert t["gross"] == 32.00
    assert t["fees"] == 1.40
    assert t["net"] == 30.60
    assert t["refunds"] == 8.00
    assert t["feeRatePct"] == 4.38  # 1.40 / 32.00 = 4.375% -> 4.38
    assert r["source"]["setAside"] == {"payout": 1, "stripe_fee": 1}


def test_event_grouping_and_lead_times():
    rows, header = load(ROWS)
    r = a.analyse(rows, header, EVENTS)
    assert len(r["byEvent"]) == 1
    e = r["byEvent"][0]
    assert e["label"] == "Synthetic Concert A"
    assert e["payments"] == 3 and e["refundCount"] == 1
    assert e["medianLeadDays"] == 1.0  # leads 0.375, 1.0, 14.0
    assert e["shareLast24Hours"] == round(1 / 3, 4)  # only the 0.375-day sale is inside 24h
    assert e["shareLast7Days"] == round(2 / 3, 4)
    assert e["firstSale"] == "2026-02-21" and e["lastSale"] == "2026-03-07"
    curve = {p["daysBefore"]: p["share"] for p in r["leadCurves"]["evtA"]}
    assert curve[14] == round(1 / 3, 4)  # only the 14-day lead is at least 14 days out
    assert curve[0] == 1.0


def test_no_personal_data_in_output():
    rows, header = load(ROWS)
    text = json.dumps(a.analyse(rows, header, EVENTS))
    assert "example.invalid" not in text
    assert "ch_1" not in text and "po_1" not in text


def test_pence_are_detected():
    rows, header = load([[*r[:2], str(int(float(r[2]) * 100)), str(int(float(r[3]) * 100)), *r[4:]] for r in ROWS])
    msgs = []
    r = a.analyse(rows, header, EVENTS, warn=msgs.append)
    assert r["totals"]["gross"] == 32.00
    assert any("pence" in m for m in msgs)


def test_summer_time_hours_are_london():
    # 2026-07-04 18:30 UTC is 19:30 in London (BST); 4 July 2026 is a Saturday -> weekday index 5
    rows, header = load([["ch_9", "charge", "10.00", "0.30", "9.70", "gbp", "2026-07-04 18:30:00", "Ticket", "", ""]])
    r = a.analyse(rows, header, {})
    if a.LONDON is None:
        pytest.skip("no tz database")
    assert r["weekHours"][5][19] == 1


def test_missing_columns_explained():
    rows, header = load([["x"]], header=["foo"])
    with pytest.raises(a.AnalyseError) as err:
        a.analyse(rows, header, {})
    assert "created" in str(err.value) and "foo" in str(err.value)


def test_no_sales_is_an_error():
    rows, header = load([ROWS[4]])
    with pytest.raises(a.AnalyseError):
        a.analyse(rows, header, EVENTS)


def test_no_type_column_warns():
    hdr = ["Amount", "Fee", "Created (UTC)"]
    rows, header = load([["5.00", "0.20", "2026-03-01 12:00:00"], ["-5.00", "0", "2026-03-02 12:00:00"]], header=hdr)
    msgs = []
    r = a.analyse(rows, header, {}, warn=msgs.append)
    assert r["totals"]["payments"] == 1 and r["totals"]["refunds"] == 5.0
    assert any("Type" in m for m in msgs)


def test_bad_events_file(tmp_path):
    p = tmp_path / "e.json"
    p.write_text(json.dumps({"k": {"date": "2026-01-01"}}))
    with pytest.raises(a.AnalyseError):
        a.load_events(p)
    p.write_text(json.dumps({"k": {"label": "X", "date": "07/03/2026"}}))
    with pytest.raises(a.AnalyseError):
        a.load_events(p)


def test_end_to_end_cli(tmp_path):
    src = tmp_path / "in.csv"
    src.write_text(csv_text(ROWS), encoding="utf-8")
    ev = tmp_path / "ev.json"
    ev.write_text(json.dumps(EVENTS))
    out = tmp_path / "sub" / "sales.json"
    assert a.main([str(src), "--events", str(ev), "--out", str(out)]) == 0
    data = json.loads(out.read_text())
    assert data["totals"]["gross"] == 32.0 and data["synthetic"] is False


def test_cli_reports_errors(tmp_path, capsys):
    src = tmp_path / "bad.csv"
    src.write_text("foo,bar\n1,2\n")
    assert a.main([str(src), "--out", str(tmp_path / "o.json")]) == 1
    assert "error:" in capsys.readouterr().err


def test_synthetic_flag(tmp_path):
    src = tmp_path / "in.csv"
    src.write_text(csv_text(ROWS), encoding="utf-8")
    out = tmp_path / "s.json"
    assert a.main([str(src), "--out", str(out), "--synthetic"]) == 0
    assert json.loads(out.read_text())["synthetic"] is True
