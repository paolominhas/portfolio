"""Load data/ai_employers.json, merged with any local verification result (`vcjobs ai verify --save`)."""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from importlib import resources
from pathlib import Path
from typing import Optional


@dataclass
class Employer:
    id: str
    name: str
    category: str
    hq: str
    offices: list[str]
    angle: str
    domain: str
    careers_url: Optional[str] = None
    boards: list[str] = field(default_factory=list)
    evidence: str = "candidate"          # seen | named | candidate | verified
    evidence_note: str = ""
    grad_url: Optional[str] = None
    failed_boards: list[str] = field(default_factory=list)   # boards a local verify found dead

    @property
    def mode(self) -> str:
        return "auto" if self.boards else "manual"

    @property
    def link(self) -> str:
        return self.careers_url or f"https://{self.domain}"


@dataclass
class Programme:
    id: str
    name: str
    employer: str
    kind: str
    url: str
    who: str
    where: str
    window: str
    evidence: str = "candidate"
    evidence_note: str = ""


def verified_path(data_dir: Path) -> Path:
    return Path(data_dir) / "ai_verified.json"


def load_ai_registry(data_dir: Optional[Path] = None) -> tuple[list[Employer], list[Programme], dict]:
    with resources.files("vcjobs").joinpath("data/ai_employers.json").open("r", encoding="utf-8") as f:
        raw = json.load(f)
    employers = [Employer(**d) for d in raw["employers"]]
    programmes = [Programme(**d) for d in raw["programmes"]]
    local = {}
    if data_dir is not None and verified_path(data_dir).exists():
        local = json.loads(verified_path(data_dir).read_text(encoding="utf-8"))
    for e in employers:
        res = local.get(e.id, {})
        ok = [b for b, r in res.items() if r.get("ok")]
        e.failed_boards = [b for b, r in res.items() if not r.get("ok")]
        if ok:
            e.evidence = "verified"
    meta = {k: v for k, v in raw.items() if k not in ("employers", "programmes")}
    return employers, programmes, meta


def find_employer(key: str, employers: list[Employer]) -> Optional[Employer]:
    k = key.lower().strip()
    for e in employers:
        if k in (e.id, e.name.lower(), e.domain):
            return e
    return None
