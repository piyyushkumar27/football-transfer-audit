"""Load transfers from CSV or JSON files with precise error reporting."""

from __future__ import annotations

import csv
import json
from pathlib import Path

from football_transfer_audit.models import Transfer, ValidationError


class LoadError(ValueError):
    """Raised when a file cannot be loaded (missing, malformed, invalid rows)."""


def _read_text(path: Path) -> str:
    if not path.exists():
        raise LoadError(f"File not found: {path}")
    if not path.is_file():
        raise LoadError(f"Not a file: {path}")
    try:
        return path.read_text(encoding="utf-8-sig")
    except OSError as exc:
        raise LoadError(f"Could not read {path}: {exc}") from exc


def load_csv(path: str | Path) -> list[Transfer]:
    """Load transfers from a CSV file with a header row."""
    p = Path(path)
    text = _read_text(p)
    reader = csv.DictReader(text.splitlines())
    if reader.fieldnames is None:
        raise LoadError(f"{p}: CSV has no header row")
    transfers: list[Transfer] = []
    errors: list[str] = []
    for lineno, row in enumerate(reader, start=2):
        # Skip fully-empty rows (common in spreadsheet exports).
        if row is None or all(v is None or str(v).strip() == "" for v in row.values()):
            continue
        try:
            transfers.append(Transfer.from_dict(dict(row), source=f"{p}:{lineno}"))
        except ValidationError as exc:
            errors.append(str(exc))
    if errors:
        raise LoadError(f"{p}: {len(errors)} invalid row(s):\n" + "\n".join(errors))
    if not transfers:
        raise LoadError(f"{p}: no transfer records found")
    return transfers


def load_json(path: str | Path) -> list[Transfer]:
    """Load transfers from a JSON file (list of objects or {"transfers": [...]})."""
    p = Path(path)
    text = _read_text(p)
    try:
        payload = json.loads(text)
    except json.JSONDecodeError as exc:
        raise LoadError(f"{p}: invalid JSON: {exc}") from exc
    records = payload["transfers"] if isinstance(payload, dict) and "transfers" in payload else payload
    if not isinstance(records, list):
        raise LoadError(f"{p}: JSON must be a list of transfer objects (or an object with a 'transfers' list)")
    transfers: list[Transfer] = []
    errors: list[str] = []
    for idx, record in enumerate(records, start=1):
        try:
            transfers.append(Transfer.from_dict(record, source=f"{p}[{idx}]"))
        except ValidationError as exc:
            errors.append(str(exc))
    if errors:
        raise LoadError(f"{p}: {len(errors)} invalid record(s):\n" + "\n".join(errors))
    if not transfers:
        raise LoadError(f"{p}: no transfer records found")
    return transfers


def load_transfers(path: str | Path) -> list[Transfer]:
    """Auto-detect format by file extension (.csv / .json)."""
    p = Path(path)
    suffix = p.suffix.lower()
    if suffix == ".csv":
        return load_csv(p)
    if suffix == ".json":
        return load_json(p)
    raise LoadError(f"{p}: unsupported format {suffix!r} (expected .csv or .json)")
