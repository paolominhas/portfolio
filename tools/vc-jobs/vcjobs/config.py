"""Settings. Everything has a safe default; environment variables override."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path


def _env(name: str, default: str) -> str:
    return os.environ.get(name, default)


@dataclass
class Settings:
    # Identify yourself. A scraper with no way to contact its operator is rude and easy to block.
    contact: str = field(default_factory=lambda: _env("VCJOBS_CONTACT", "info@paolo.org.uk"))
    homepage: str = field(default_factory=lambda: _env("VCJOBS_HOMEPAGE", "https://web.paolo.org.uk/portfolio/vc-jobs"))
    min_delay_s: float = field(default_factory=lambda: float(_env("VCJOBS_MIN_DELAY", "1.0")))
    timeout_s: float = field(default_factory=lambda: float(_env("VCJOBS_TIMEOUT", "20")))
    max_retries: int = 3
    max_bytes: int = 4_000_000          # refuse to read bigger bodies than this
    obey_robots: bool = True            # do not turn this off
    cache_ttl_s: int = field(default_factory=lambda: int(_env("VCJOBS_CACHE_TTL", str(6 * 3600))))
    robots_ttl_s: int = 24 * 3600
    workers: int = 4                    # across different hosts; each host is still serial
    data_dir: Path = field(default_factory=lambda: Path(_env("VCJOBS_DATA", "./vcjobs-data")))
    # AI layer (optional, off by default)
    llm_enabled: bool = False
    llm_model: str = field(default_factory=lambda: _env("VCJOBS_LLM_MODEL", "claude-haiku-5-5"))
    llm_max_calls: int = 200            # hard budget per run
    llm_max_input_chars: int = 12_000
    llm_max_output_tokens: int = 1_500

    @property
    def user_agent(self) -> str:
        return f"vcjobs/0.1 (+{self.homepage}; contact: {self.contact})"

    @property
    def db_path(self) -> Path:
        return self.data_dir / "vcjobs.sqlite3"
