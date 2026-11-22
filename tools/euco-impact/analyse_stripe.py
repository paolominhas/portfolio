#!/usr/bin/env python3
"""
Turn a Stripe payments export into the aggregate figures the EUCO impact page shows.

    python tools/euco-impact/analyse_stripe.py stripe-export.csv \
        --events tools/euco-impact/events.json \
        --out src/data/euco-impact/sales.json

Standard library only (Python 3.9+). Nothing is sent anywhere.

WHAT IT KEEPS AND WHAT IT NEVER WRITES
  Kept:    counts and money totals, per concert, per hour of the week, per price.
  Dropped: names, e-mail addresses, card details, customer and charge IDs. The
           output cannot identify a buyer. Only the concert key (for example the
           value of metadata[event_id]) is carried through.

WHAT COUNTS AS A SALE
  Charges and payments are sales. Refunds are subtracted and reported on their own.
  Payouts, transfers, Stripe fees billed separately and adjustments are not sales
  and are counted only so you can see they were set aside. If the export has no
  "Type" column, a positive amount is a sale and a negative one a refund, and the
  script warns you to check there are no payouts in the file.

EVENTS FILE (optional but recommended), JSON:
    { "evt_march":  { "label": "A Night in Italy", "date": "2026-03-07" },
      "Aurora":     { "label": "Aurora Skies",     "date": "2026-03-20" } }
  A key matches a row if it equals the row's concert key (metadata[event_id]) or
  appears, ignoring case, in its description. With dates the script can work out
  how far ahead of each concert people bought.
"""
from __future__ import annotations

import argparse
import csv
import json
import statistics
import sys
from collections import defaultdict
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any, Optional

try:  # Windows needs the tzdata package for this; fall back to UTC with a warning
    from zoneinfo import ZoneInfo
    LONDON: Any = ZoneInfo("Europe/London")
except Exception:  # pragma: no cover
    LONDON = None

ALIASES = {
    "created": ["created (utc)", "created date (utc)", "created date", "created", "date", "balance transaction created (utc)"],
    "amount": ["amount", "gross", "gross amount", "amount (gbp)"],
    "fee": ["fee", "fees", "stripe fee"],
    "net": ["net", "net amount"],
    "type": ["type", "reporting category", "category", "balance transaction type"],
    "description": ["description", "statement descriptor", "memo"],
    "event": ["metadata[event_id]", "event_id", "event", "metadata[event]", "metadata[concert_id]", "metadata[concert]"],
    "currency": ["currency"],
    "status": ["status"],
}

SALE_TYPES = {"charge", "payment", "payment_intent", "payment_charge"}
REFUND_TYPES = {"refund", "payment_refund", "charge_refund"}
IGNORED_TYPES = {"payout", "transfer", "payout_failure", "payout_cancel", "stripe_fee", "adjustment", "payout_reversal", "network_cost", "advance"}

CURVE_DAYS = [28, 21, 14, 10, 7, 5, 3, 2, 1, 0]


class AnalyseError(Exception):
    pass


def norm(s: str) -> str:
    return " ".join(s.strip().lower().replace("_", " ").split())


def find_columns(header: list[str]) -> dict[str, Optional[str]]:
    by_norm = {norm(h): h for h in header}
    cols: dict[str, Optional[str]] = {}
    for key, names in ALIASES.items():
        cols[key] = next((by_norm[norm(n)] for n in names if norm(n) in by_norm), None)
    # any metadata[...] column that looks like an event key, if none matched
    if cols["event"] is None:
        cols["event"] = next((h for h in header if norm(h).startswith("metadata[") and ("event" in norm(h) or "concert" in norm(h))), None)
    return cols


def money(raw: str) -> Decimal:
    s = (raw or "").strip().replace(",", "").replace("£", "").replace("$", "").replace("€", "")
    if s in ("", "-"):
        return Decimal(0)
    neg = s.startswith("(") and s.endswith(")")
    s = s.strip("()")
    try:
        v = Decimal(s)
    except InvalidOperation as exc:
        raise AnalyseError(f"cannot read {raw!r} as an amount") from exc
    return -v if neg else v


def parse_when(raw: str) -> datetime:
    s = raw.strip().replace("T", " ").rstrip("Z")
    s = s.split(".")[0]  # drop fractional seconds
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%d", "%d/%m/%Y %H:%M:%S", "%d/%m/%Y %H:%M", "%d/%m/%Y"):
        try:
            return datetime.strptime(s, fmt).replace(tzinfo=timezone.utc)
        except ValueError:
            continue
    raise AnalyseError(f"cannot read {raw!r} as a date and time (expected e.g. 2026-03-07 18:45:12)")


def to_london(dt: datetime) -> datetime:
    return dt.astimezone(LONDON) if LONDON else dt


def load_events(path: Optional[Path]) -> dict[str, dict[str, Any]]:
    if not path:
        return {}
    raw = json.loads(path.read_text(encoding="utf-8"))
    out: dict[str, dict[str, Any]] = {}
    for key, v in raw.items():
        if not isinstance(v, dict) or "label" not in v:
            raise AnalyseError(f'events file: "{key}" needs a "label" (and optionally a "date" like 2026-03-07)')
        d = v.get("date")
        if d:
            try:
                date.fromisoformat(d)
            except ValueError as exc:
                raise AnalyseError(f'events file: "{key}" has a bad date {d!r}; use YYYY-MM-DD') from exc
        out[key] = {"label": v["label"], "date": d}
    return out


def match_event(key_value: str, description: str, events: dict[str, dict[str, Any]]) -> tuple[str, str, Optional[str]]:
    """Returns (group key, label, concert date or None)."""
    if key_value and key_value in events:
        e = events[key_value]
        return key_value, e["label"], e["date"]
    hay = description.lower()
    for k, e in events.items():
        if k.lower() in hay or (key_value and k.lower() == key_value.lower()):
            return k, e["label"], e["date"]
    if key_value:
        return key_value, key_value, None
    return "(no concert key)", "No concert key on the payment", None


def detect_divisor(rows: list[dict[str, str]], col: str, setting: str) -> Decimal:
    if setting != "auto":
        return Decimal(setting)
    vals = [(r.get(col) or "").strip() for r in rows if (r.get(col) or "").strip()]
    if vals and all(v.lstrip("-").isdigit() for v in vals) and max(abs(int(v)) for v in vals) >= 100:
        return Decimal(100)  # whole numbers of pence
    return Decimal(1)


def analyse(rows: list[dict[str, str]], header: list[str], events: dict[str, dict[str, Any]], divisor: str = "auto", warn=lambda m: None) -> dict[str, Any]:
    cols = find_columns(header)
    for need in ("created", "amount"):
        if cols[need] is None:
            raise AnalyseError(f"cannot find a {need!r} column. Columns in the file: {', '.join(header)}")
    if cols["fee"] is None:
        warn("no fee column found: fees will be reported as 0")
    if cols["type"] is None:
        warn("no Type column found: treating positive amounts as sales and negative as refunds. Check no payouts are in the file.")
    if cols["event"] is None and not events:
        warn("no concert key column and no --events file: all sales will be grouped together")
    if LONDON is None:
        warn("time zone data missing (pip install tzdata on Windows): times are in UTC, so hours may be an hour out in summer")

    div = detect_divisor(rows, cols["amount"], divisor)
    if div != 1:
        warn(f"amounts look like pence: dividing by {div}")

    totals = defaultdict(Decimal)
    counts: dict[str, int] = defaultdict(int)
    ignored: dict[str, int] = defaultdict(int)
    ev: dict[str, dict[str, Any]] = {}
    price: dict[Decimal, list[Decimal]] = defaultdict(lambda: [Decimal(0), Decimal(0)])
    heat = [[0] * 24 for _ in range(7)]
    daily: dict[str, Decimal] = defaultdict(Decimal)
    first_seen: Optional[datetime] = None
    last_seen: Optional[datetime] = None
    currencies: set[str] = set()

    for r in rows:
        typ = norm(r.get(cols["type"] or "", "") or "").replace(" ", "_")
        amount = money(r[cols["amount"]]) / div
        fee = (money(r.get(cols["fee"] or "", "") or "0") / div) if cols["fee"] else Decimal(0)
        when = to_london(parse_when(r[cols["created"]]))
        if cols["currency"] and r.get(cols["currency"]):
            currencies.add(r[cols["currency"]].strip().upper())

        if cols["type"]:
            if typ in IGNORED_TYPES:
                ignored[typ] += 1
                continue
            if typ in REFUND_TYPES or (typ not in SALE_TYPES and amount < 0):
                kind = "refund"
            elif typ in SALE_TYPES:
                kind = "sale"
            else:
                ignored[typ or "(blank type)"] += 1
                continue
        else:
            kind = "refund" if amount < 0 else "sale"

        key, label, cdate = match_event(r.get(cols["event"] or "", "") or "", r.get(cols["description"] or "", "") or "", events)
        e = ev.setdefault(key, {"id": key, "label": label, "concertDate": cdate, "payments": 0, "gross": Decimal(0), "fees": Decimal(0), "refunds": Decimal(0), "refundCount": 0, "_leads": [], "_times": [], "afterConcert": 0})

        if kind == "refund":
            e["refunds"] += -abs(amount)
            e["refundCount"] += 1
            totals["refunds"] += abs(amount)
            counts["refunds"] += 1
            continue

        e["payments"] += 1
        e["gross"] += amount
        e["fees"] += fee
        e["_times"].append(when)
        totals["gross"] += amount
        totals["fees"] += fee
        counts["payments"] += 1
        price[amount][0] += 1
        price[amount][1] += amount
        heat[when.weekday()][when.hour] += 1
        daily[when.date().isoformat()] += amount
        first_seen = when if first_seen is None or when < first_seen else first_seen
        last_seen = when if last_seen is None or when > last_seen else last_seen
        if cdate:
            concert_at = datetime.combine(date.fromisoformat(cdate), time(19, 30), tzinfo=LONDON or timezone.utc)
            lead = (concert_at - when).total_seconds() / 86400
            if lead < 0:
                e["afterConcert"] += 1
                lead = 0.0
            e["_leads"].append(lead)

    if counts["payments"] == 0:
        raise AnalyseError("no sales found in the file. Check the Type column and that this is a payments export.")

    by_event = []
    curves: dict[str, list[dict[str, float]]] = {}
    for key, e in sorted(ev.items(), key=lambda kv: (kv[1]["concertDate"] or "9999", kv[1]["label"])):
        if e["payments"] == 0:
            continue
        times = sorted(e["_times"])
        leads = sorted(e["_leads"])
        item: dict[str, Any] = {
            "id": e["id"], "label": e["label"], "concertDate": e["concertDate"],
            "payments": e["payments"], "gross": float(e["gross"]), "fees": float(e["fees"]),
            "net": float(e["gross"] - e["fees"]), "refunds": float(e["refunds"]), "refundCount": e["refundCount"],
            "firstSale": times[0].date().isoformat(), "lastSale": times[-1].date().isoformat(),
            "daysOnSale": (times[-1].date() - times[0].date()).days + 1,
            "avgPayment": float(e["gross"] / e["payments"]),
            "medianLeadDays": round(statistics.median(leads), 1) if leads else None,
            "shareLast7Days": round(sum(1 for x in leads if x < 7) / len(leads), 4) if leads else None,
            "shareLast24Hours": round(sum(1 for x in leads if x < 1) / len(leads), 4) if leads else None,
            "afterConcert": e["afterConcert"],
        }
        by_event.append(item)
        if leads:
            curves[e["id"]] = [{"daysBefore": d, "share": round(sum(1 for x in leads if x >= d) / len(leads), 4)} for d in CURVE_DAYS]

    gross, fees = totals["gross"], totals["fees"]
    return {
        "generated": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "synthetic": False,
        "source": {
            "rows": len(rows), "salesCounted": counts["payments"], "refundsCounted": counts["refunds"],
            "setAside": dict(ignored), "from": first_seen.date().isoformat() if first_seen else None,
            "to": last_seen.date().isoformat() if last_seen else None,
            "currency": sorted(currencies) if currencies else None, "timeZone": "Europe/London" if LONDON else "UTC",
        },
        "totals": {
            "payments": counts["payments"], "gross": float(gross), "fees": float(fees), "net": float(gross - fees),
            "refunds": float(totals["refunds"]), "feeRatePct": round(float(fees / gross * 100), 2) if gross else None,
            "avgPayment": round(float(gross / counts["payments"]), 2),
        },
        "byEvent": by_event,
        "leadCurves": curves,
        "priceMix": [{"amount": float(a), "payments": int(v[0]), "gross": float(v[1])} for a, v in sorted(price.items(), key=lambda kv: -kv[1][0])[:12]],
        "weekHours": heat,
        "dailyGross": [{"date": d, "gross": float(v)} for d, v in sorted(daily.items())],
    }


def read_csv(path: Path) -> tuple[list[dict[str, str]], list[str]]:
    with path.open(newline="", encoding="utf-8-sig") as f:
        sample = f.read(4096)
        f.seek(0)
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t") if sample else csv.excel
        reader = csv.DictReader(f, dialect=dialect)
        header = list(reader.fieldnames or [])
        rows = [dict(r) for r in reader]
    return rows, header


def main(argv: Optional[list[str]] = None) -> int:
    ap = argparse.ArgumentParser(description="Aggregate a Stripe export for the EUCO impact page (no personal data is written).")
    ap.add_argument("csv", type=Path, help="Stripe payments / balance transactions export (.csv)")
    ap.add_argument("--events", type=Path, help="JSON mapping concert keys to labels and dates")
    ap.add_argument("--out", type=Path, default=Path("sales.json"))
    ap.add_argument("--divisor", default="auto", help="auto (default), 1 for pounds, 100 for pence")
    ap.add_argument("--synthetic", action="store_true", help="mark the output as made-up test data; the page then shows a banner saying so")
    args = ap.parse_args(argv)
    try:
        rows, header = read_csv(args.csv)
        result = analyse(rows, header, load_events(args.events), args.divisor, warn=lambda m: print(f"warning: {m}", file=sys.stderr))
    except (AnalyseError, OSError, json.JSONDecodeError, csv.Error) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    if args.synthetic:
        result["synthetic"] = True
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(result, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    t = result["totals"]
    print(f"{t['payments']} sales, £{t['gross']:,.2f} gross, £{t['fees']:,.2f} fees ({t['feeRatePct']}%), £{t['net']:,.2f} net")
    for e in result["byEvent"]:
        print(f"  {e['label']:<34} {e['payments']:>4} payments  £{e['gross']:>9,.2f}")
    if result["source"]["setAside"]:
        print("set aside (not sales):", ", ".join(f"{k} x{v}" for k, v in result["source"]["setAside"].items()))
    print(f"wrote {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
