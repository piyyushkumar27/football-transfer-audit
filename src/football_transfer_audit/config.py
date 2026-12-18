"""Optional JSON config file support for audit thresholds."""

from __future__ import annotations

import json
from pathlib import Path

from football_transfer_audit.audit import AuditConfig


class ConfigError(ValueError):
    """Raised when a config file is missing, malformed or invalid."""


def load_config(path: str | Path | None) -> AuditConfig:
    """Load an AuditConfig from JSON. Returns defaults when path is None."""
    if path is None:
        return AuditConfig()
    p = Path(path)
    if not p.exists():
        raise ConfigError(f"Config file not found: {p}")
    try:
        payload = json.loads(p.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise ConfigError(f"{p}: invalid JSON: {exc}") from exc
    if not isinstance(payload, dict):
        raise ConfigError(f"{p}: config must be a JSON object")
    allowed = set(AuditConfig.__dataclass_fields__)
    unknown = set(payload) - allowed
    if unknown:
        raise ConfigError(f"{p}: unknown config keys: {sorted(unknown)} (allowed: {sorted(allowed)})")
    try:
        cfg = AuditConfig(**payload)
    except TypeError as exc:
        raise ConfigError(f"{p}: invalid config: {exc}") from exc
    problems = cfg.validate()
    if problems:
        raise ConfigError(f"{p}: invalid config: " + "; ".join(problems))
    return cfg
