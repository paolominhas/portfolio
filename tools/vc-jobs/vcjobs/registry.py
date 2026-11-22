"""Load the fund registry (data/funds.json). Hostnames to try for funds without a known board are derived from the domain."""
from __future__ import annotations

import json
from importlib import resources
from typing import Optional

from .models import Fund

PROBE_PREFIXES = ("jobs", "careers", "talent", "opportunities")


def load_registry() -> tuple[list[Fund], dict]:
    with resources.files("vcjobs").joinpath("data/funds.json").open("r", encoding="utf-8") as f:
        raw = json.load(f)
    funds = []
    for d in raw["funds"]:
        fund = Fund(**d)
        fund.probe_hosts = [f"{p}.{fund.domain}" for p in PROBE_PREFIXES]
        funds.append(fund)
    meta = {k: v for k, v in raw.items() if k != "funds"}
    return funds, meta


def find_fund(key: str) -> Optional[Fund]:
    funds, _ = load_registry()
    k = key.lower().strip()
    for f in funds:
        if k in (f.id, f.name.lower(), f.domain):
            return f
    return None
